// claude-sdk：按账户提供 Anthropic 格式的 Messages API，由官方 CLI `claude` 完成请求
// 仅供内网访问；除 /health 外所有路由都需要 CLAUDE_SDK_KEY；任何路由都不返回 token
import { timingSafeEqual } from 'node:crypto'
import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { createAuth } from './auth.mjs'
import { SdkError, collectMessage, runMessages } from './runner.mjs'

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const ROUTE_RE = /^\/(a|auth)\/(.+?)(\/v1\/messages|\/login|\/code|\/logout)?$/
const MAX_BODY = 32 * 1024 * 1024

const MIN_KEY_LENGTH = 32

const send = (res, status, body, headers = {}) => {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json', ...headers })
  res.end(text)
}
const anthropicError = (res, status, type, message, headers) =>
  send(res, status, { type: 'error', error: { type, message } }, headers)
const sdkErrorResponse = (res, e) =>
  anthropicError(
    res,
    e.status,
    e.type,
    e.message,
    e.retryAfter ? { 'retry-after': String(e.retryAfter) } : {}
  )

function authorized(req, key) {
  const given =
    req.headers['x-api-key'] || req.headers.authorization?.replace(/^Bearer\s+/i, '') || ''
  const a = Buffer.from(String(given))
  const b = Buffer.from(key)
  return a.length === b.length && timingSafeEqual(a, b)
}

async function readJson(req) {
  let size = 0
  const chunks = []
  for await (const c of req) {
    size += c.length
    if (size > MAX_BODY) throw new SdkError(413, 'request_too_large', 'request body too large')
    chunks.push(c)
  }
  if (!size) return {}
  try {
    return JSON.parse(Buffer.concat(chunks))
  } catch {
    throw new SdkError(400, 'invalid_request_error', 'invalid JSON')
  }
}

const sse = (ev) => `event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`

async function messages(req, res, id, { claude, configRoot, timeoutMs }) {
  const body = await readJson(req)
  const client = new AbortController()
  res.on('close', () => {
    if (!res.writableFinished) client.abort(new Error('client closed'))
  })
  const signal = AbortSignal.any([client.signal, AbortSignal.timeout(timeoutMs)])
  const events = runMessages({ accountId: id, body, signal, claude, configRoot })
  try {
    if (!body.stream) return send(res, 200, await collectMessage(events))
    for await (const ev of events) {
      if (!res.headersSent) {
        res.writeHead(200, {
          'content-type': 'text/event-stream',
          'cache-control': 'no-cache',
          connection: 'keep-alive'
        })
      }
      res.write(sse(ev))
    }
    res.end()
  } catch (e) {
    if (client.signal.aborted) return // 客户端已断开，CLI 已被结束
    const err =
      e instanceof SdkError
        ? e
        : new SdkError(502, 'api_error', e?.name === 'TimeoutError' ? 'timeout' : 'CLI error')
    if (!res.headersSent) return sdkErrorResponse(res, err)
    res.end(sse({ type: 'error', error: { type: err.type, message: err.message } }))
  }
}

export function createServer({
  key,
  claude = 'claude',
  configRoot = '/accounts',
  timeoutMs = 300_000,
  maxConcurrency = 4
}) {
  if (!key || key.length < MIN_KEY_LENGTH) {
    throw new Error(`CLAUDE_SDK_KEY is required (at least ${MIN_KEY_LENGTH} characters)`)
  }
  const auth = createAuth({ claude, configRoot })
  const opts = { claude, configRoot, timeoutMs }
  if (!Number.isInteger(maxConcurrency) || maxConcurrency < 1) {
    throw new Error('CLAUDE_SDK_MAX_CONCURRENCY must be an integer >= 1')
  }
  // 每个请求一个 CLI 进程（约 250 MB）：超过并发上限时返回 529
  // 并带 x-claude-sdk-saturated：这是容器本身满载，中转服务不应据此排除账户
  let active = 0

  return http.createServer(async (req, res) => {
    try {
      const path = req.url.split('?')[0]
      if (req.method === 'GET' && path === '/health') return send(res, 200, { status: 'ok' })
      if (!authorized(req, key))
        return anthropicError(res, 401, 'authentication_error', 'invalid key')
      const m = path.match(ROUTE_RE)
      if (!m) return anthropicError(res, 404, 'not_found_error', 'unknown route')
      const [, kind, rawId, tail = ''] = m
      let id
      try {
        id = decodeURIComponent(rawId)
      } catch {
        id = ''
      }
      if (!ID_RE.test(id))
        return anthropicError(res, 400, 'invalid_request_error', 'invalid account id')
      const route = `${req.method} ${kind}${tail}`

      if (route === 'POST a/v1/messages') {
        if (active >= maxConcurrency) {
          return anthropicError(res, 529, 'overloaded_error', 'too many concurrent requests', {
            'x-claude-sdk-saturated': '1',
            'retry-after': '1'
          })
        }
        active++
        try {
          return await messages(req, res, id, opts)
        } finally {
          active--
        }
      }
      const out =
        route === 'GET auth'
          ? [200, await auth.status(id)]
          : route === 'POST auth/login'
            ? await auth.login(id)
            : route === 'POST auth/code'
              ? await auth.code(id, await readJson(req))
              : route === 'POST auth/logout'
                ? await auth.logout(id)
                : null
      if (!out) return anthropicError(res, 404, 'not_found_error', 'unknown route')
      return send(res, out[0], out[1])
    } catch (e) {
      if (res.headersSent) return res.end()
      if (e instanceof SdkError) return sdkErrorResponse(res, e)
      // 不返回细节：CLI 输出可能包含账户信息
      return anthropicError(res, 502, 'api_error', 'internal error')
    }
  })
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createServer({
    key: process.env.CLAUDE_SDK_KEY,
    claude: process.env.CLAUDE_SDK_CLAUDE_BIN || 'claude',
    configRoot: process.env.CLAUDE_SDK_ACCOUNTS_DIR || '/accounts',
    timeoutMs: Number(process.env.CLAUDE_SDK_TIMEOUT_MS || 300_000),
    maxConcurrency: Number(process.env.CLAUDE_SDK_MAX_CONCURRENCY ?? 4)
  })
  const port = Number(process.env.PORT || 8787)
  server.listen(port, () => console.log(`claude-sdk listening on ${port}`))
}
