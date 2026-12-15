# Claude SDK mode (optional)

[中文](claude-sdk.md) | English

The Claude SDK mode lets an API key be served by **the official `claude` CLI** instead of the
relay replaying the OAuth token of a Claude subscription. It is optional: without the `sdk`
Docker profile and without a key set to SDK, nothing changes.

## Why

- **Direct** (default, current behaviour): the relay stores the subscription OAuth token and
  sends the requests to Anthropic itself.
- **SDK**: each request is sent by Anthropic's own client, `claude -p`, running in a separate
  container. The subscription is signed in by the CLI; its token stays in the CLI's config
  directory inside the container and never reaches the relay, Redis or the browser.

Anthropic's terms restrict how subscription (Claude Pro / Max) credentials may be used outside
its own clients. The SDK mode is for operators who want their subscription traffic to go through
the official client.

## How it works

```
client (cr_ key, claudeMode = sdk)
  → relay: auth, rate limits, scheduler
  → claude-sdk account?  → claude-sdk container (internal network, CLAUDE_SDK_KEY)
                             → one `claude -p` process per request, CLAUDE_CONFIG_DIR per account
                             → Anthropic
  → Console account?     → unchanged path
```

- The container exposes an Anthropic Messages API per account
  (`POST /a/<account>/v1/messages`, stream or not) and sign-in routes (`/auth/<account>`). No
  route returns a token.
- The relay records usage and cost like for other accounts, with account type `claude-sdk`.
- Each request starts a fresh CLI process with tools, MCP, memory, slash commands and
  auto-update turned off; the process (and its children) is killed at the end of the request or
  when the client disconnects.

## Scheduling

| API key | Accounts used |
| --- | --- |
| Direct (no `claudeMode`, keys created before this feature) | as before: Claude OAuth, Console, Bedrock…; never `claude-sdk` |
| SDK | `claude-sdk` and Console accounts, and CCR when the client asks for it with the `ccr,` model prefix (no Claude OAuth, no Bedrock) |
| SDK, request the CLI cannot serve (see Limits) | Console accounts only |
| Key bound to a dedicated account | that account, as before |

Groups work as usual: a `claude-sdk` account can join a Claude group. Sticky sessions follow the
same rules (a session stuck on a `claude-sdk` account moves on when the next request cannot be
served by the CLI).

## Installation (Docker Compose)

1. Pick a shared secret (at least 32 characters) for the relay and the container, and put it
   in `.env`:

   ```bash
   echo "CLAUDE_SDK_KEY=$(openssl rand -hex 32)" >> .env
   ```

2. Start with the `sdk` profile (it builds `docker/claude-sdk`):

   ```bash
   docker compose --profile sdk up -d
   ```

The container listens on port 8787 of the Compose network only (no port on the host). Logins are
kept in the `claude_sdk_accounts` volume.

Without Docker Compose: build and run `docker/claude-sdk` yourself, then set `CLAUDE_SDK_URL`
(default `http://claude-sdk:8787`) and `CLAUDE_SDK_KEY` on the relay.

| Variable | Where | Default | Meaning |
| --- | --- | --- | --- |
| `CLAUDE_SDK_KEY` | relay and container | — | shared secret, at least 32 characters; the container refuses to start otherwise |
| `CLAUDE_SDK_URL` | relay | `http://claude-sdk:8787` | container address |
| `CLAUDE_SDK_TIMEOUT_MS` | container and relay (Compose passes it to both) | `300000` | maximum duration of one request; the relay waits this plus 30 s |
| `CLAUDE_SDK_MAX_CONCURRENCY` | container | `4` | CLI processes running at once (integer ≥ 1); above it the container answers `529` |
| `CLAUDE_SDK_ACCOUNTS_DIR` | container | `/accounts` | one CLI config directory per account |

## Connect an account

1. Admin → Accounts → Add account → Claude → **Claude subscription (official CLI)**.
2. Name, priority, groups → Create.
3. **Sign in**: a Claude page opens; sign in, then paste the code it shows → Submit.
4. The form shows the signed-in email and the subscription type.

Then set **Claude mode = SDK** on the API keys that should use it (API keys → create or edit).

Deleting an account in the admin does not delete its login in the volume: sign out first, or
remove `/accounts/<id>` from the volume.

## Limits

Requests the CLI cannot serve are sent to the next account (Console), never to the CLI:

- prefill (last message from the assistant);
- `tool_choice` forcing a tool (`tool` or `any`);
- tools in `strict` mode;
- images given by URL;
- context above about 200K tokens;
- OpenAI-format routes (`/openai/claude/…`, `/api/v1/chat/completions`): the container only
  speaks the Messages API.

Also:

- `count_tokens` on a `claude-sdk` account answers `501 not_supported` (as for CCR accounts).
- The CLI adds its own annotations to the system prompt; `temperature` and `top_p` are ignored;
  `system` is sent as text.
- One process per request: count about 250 MB of memory per concurrent request
  (`CLAUDE_SDK_MAX_CONCURRENCY`).
- The CLI version is pinned in `docker/claude-sdk/Dockerfile`; recent models need a recent CLI.
  Rebuild the image after changing it.

## Errors

- Errors returned by the Anthropic API through the CLI keep their status: `400`, `404`, `413`…
  are passed to the client and leave the account alone; `429` is passed with its `retry-after`
  (when the CLI reports the window reset) and sets the account aside like other rate-limited
  accounts; `5xx` and `529` from the API set it aside too.
- Container busy (more than `CLAUDE_SDK_MAX_CONCURRENCY` requests at once): `529` with
  `retry-after: 1` to the client; the account is **not** set aside (the container marks this case
  with `x-claude-sdk-saturated: 1`).
- Container stopped or unreachable: an Anthropic-format `502` at once (no hanging request), and
  the account is set aside; the next requests go to the next account.
- Container stuck past `CLAUDE_SDK_TIMEOUT_MS`: `504` (`Claude SDK container timed out`).
- CLI failure, or CLI signed out: `502` with the CLI message (for example
  `Not logged in · Please run /login`).
- `401` or `403` from the container (wrong `CLAUDE_SDK_KEY`, credentials refused): `502`, never a
  `401` that would look like an invalid API key; the account is set aside.
- A stream cut after the first bytes ends with an SSE `event: error`.
- An account set aside shows a **Reset status** button in the account list.

## Tests

```bash
npm test -- claudeSdk apiKeyClaudeMode   # relay side
cd docker/claude-sdk && npm test         # container, with a fake CLI (no network)
```
