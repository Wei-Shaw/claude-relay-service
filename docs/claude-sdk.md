# Claude SDK 模式（可选）

中文 | [English](claude-sdk_EN.md)

Claude SDK 模式让 API Key 改由**官方 `claude` CLI** 处理请求，而不是由中转服务重放 Claude 订阅的
OAuth 令牌。该功能为可选：不启用 Docker 的 `sdk` profile、也没有 Key 设为 SDK 时，一切行为不变。

## 为什么

- **直连**（默认，即现有行为）：中转服务保存订阅的 OAuth 令牌，自行向 Anthropic 发送请求。
- **SDK**：每个请求由 Anthropic 自己的客户端 `claude -p` 发出，运行在独立容器中。订阅由 CLI 登录，
  令牌只保存在容器内 CLI 的配置目录中，不会进入中转服务、Redis 或浏览器。

Anthropic 的条款对订阅（Claude Pro / Max）凭据在其官方客户端之外的使用有所限制。SDK 模式适合希望
订阅流量经由官方客户端发出的部署者。

## 工作方式

```
客户端（cr_ Key，claudeMode = sdk）
  → 中转服务：认证、限流、调度
  → claude-sdk 账户？ → claude-sdk 容器（内部网络，CLAUDE_SDK_KEY）
                          → 每个请求一个 `claude -p` 进程，每个账户一个 CLAUDE_CONFIG_DIR
                          → Anthropic
  → Console 账户？    → 原有流程不变
```

- 容器按账户提供 Anthropic Messages API（`POST /a/<账户>/v1/messages`，支持流式与非流式）以及登录接口
  （`/auth/<账户>`）。任何接口都不返回令牌。
- 中转服务照常记录 usage 与费用，账户类型为 `claude-sdk`。
- 每个请求启动一个新的 CLI 进程，关闭工具、MCP、记忆、斜杠命令和自动更新；请求结束或客户端断开时，
  进程（及其子进程）会被结束。

## 调度规则

| API Key | 使用的账户 |
| --- | --- |
| 直连（无 `claudeMode`，包括本功能之前创建的 Key） | 与之前相同：Claude OAuth、Console、Bedrock 等；从不使用 `claude-sdk` |
| SDK | `claude-sdk` 与 Console 账户，以及客户端用 `ccr,` 模型前缀显式指定的 CCR（不使用 Claude OAuth、Bedrock） |
| SDK，且请求 CLI 无法处理（见“限制”） | 仅 Console 账户 |
| 绑定了专属账户的 Key | 该专属账户，与之前相同 |

分组照常可用：`claude-sdk` 账户可以加入 Claude 分组。粘性会话遵循相同规则（绑定在 `claude-sdk`
账户上的会话，若下一个请求 CLI 无法处理，会切换到其他账户）。

## 安装（Docker Compose）

1. 为中转服务与容器设置同一个密钥（至少 32 个字符），写入 `.env`：

   ```bash
   echo "CLAUDE_SDK_KEY=$(openssl rand -hex 32)" >> .env
   ```

2. 使用 `sdk` profile 启动（会构建 `docker/claude-sdk`）：

   ```bash
   docker compose --profile sdk up -d
   ```

容器只在 Compose 网络内监听 8787 端口（不映射到主机）。登录信息保存在 `claude_sdk_accounts` 卷中。

不使用 Docker Compose 时：自行构建并运行 `docker/claude-sdk`，然后在中转服务上设置 `CLAUDE_SDK_URL`
（默认 `http://claude-sdk:8787`）和 `CLAUDE_SDK_KEY`。

| 变量 | 位置 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `CLAUDE_SDK_KEY` | 中转服务与容器 | — | 共享密钥，至少 32 个字符，否则容器拒绝启动 |
| `CLAUDE_SDK_URL` | 中转服务 | `http://claude-sdk:8787` | 容器地址 |
| `CLAUDE_SDK_TIMEOUT_MS` | 容器与中转服务（Compose 同时传给两者） | `300000` | 单个请求的最长时间；中转服务在此基础上再等 30 秒 |
| `CLAUDE_SDK_MAX_CONCURRENCY` | 容器 | `4` | 同时运行的 CLI 进程数上限（≥ 1 的整数），超出时容器返回 `529` |
| `CLAUDE_SDK_ACCOUNTS_DIR` | 容器 | `/accounts` | 每个账户一个 CLI 配置目录 |

## 连接账户

1. 管理后台 → 账户 → 添加账户 → Claude → **Claude 订阅（官方 CLI）**。
2. 填写名称、优先级、分组 → 创建。
3. **登录**：会打开 Claude 页面；登录后把页面显示的代码粘贴回来 → 提交。
4. 表单会显示已登录的邮箱与订阅类型。

然后在需要使用它的 API Key 上设置 **Claude 模式 = SDK**（API Keys → 创建或编辑）。

在后台删除账户不会删除卷中的登录信息：请先退出登录，或从卷中删除 `/accounts/<id>`。

## 限制

以下请求 CLI 无法处理，会交给下一个账户（Console），不会发给 CLI：

- prefill（最后一条消息来自 assistant）；
- 强制指定工具的 `tool_choice`（`tool` 或 `any`）；
- `strict` 模式的工具；
- 通过 URL 提供的图片；
- 上下文超过约 200K tokens；
- OpenAI 格式的路由（`/openai/claude/…`、`/api/v1/chat/completions`）：容器只支持 Messages API。

另外：

- `claude-sdk` 账户上的 `count_tokens` 返回 `501 not_supported`（与 CCR 账户相同）。
- CLI 会在系统提示词中加入自己的说明；`temperature` 与 `top_p` 会被忽略；`system` 以纯文本发送。
- 每个请求一个进程：每个并发请求约占 250 MB 内存（`CLAUDE_SDK_MAX_CONCURRENCY`）。
- CLI 版本固定在 `docker/claude-sdk/Dockerfile` 中；新模型需要较新的 CLI，修改后请重新构建镜像。

## 错误处理

- Anthropic API 经由 CLI 返回的错误保留原状态码：`400`、`404`、`413` 等直接返回给客户端，不影响账户；
  `429` 连同 `retry-after`（CLI 提供限流窗口重置时间时）返回，账户与其他被限流账户一样暂时排除；API
  返回的 `5xx` 与 `529` 同样暂时排除账户。
- 容器满载（同时请求数超过 `CLAUDE_SDK_MAX_CONCURRENCY`）：向客户端返回 `529` 与 `retry-after: 1`，
  账户**不会**被排除（容器用 `x-claude-sdk-saturated: 1` 标记这种情况）。
- 容器停止或无法连接：立即返回 Anthropic 格式的 `502`（请求不会挂起），账户被暂时排除，后续请求转到
  下一个账户。
- 容器超过 `CLAUDE_SDK_TIMEOUT_MS` 仍无响应：返回 `504`（`Claude SDK container timed out`）。
- CLI 故障或 CLI 未登录：返回 `502` 及 CLI 的提示（例如 `Not logged in · Please run /login`）。
- 容器返回 `401` 或 `403`（`CLAUDE_SDK_KEY` 不一致、凭据被拒绝）：返回 `502`，不会返回看起来像 API Key
  无效的 `401`；账户被暂时排除。
- 流式响应在发出首批数据后中断：以 SSE `event: error` 结束。
- 被暂时排除的账户在账户列表中显示“重置状态”按钮。

## 测试

```bash
npm test -- claudeSdk apiKeyClaudeMode   # 中转服务部分
cd docker/claude-sdk && npm test         # 容器部分，使用假的 CLI（不联网）
```
