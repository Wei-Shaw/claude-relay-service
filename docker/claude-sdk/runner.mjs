// 每个 Messages 请求启动一个新的 `claude -p` 进程，通过 stream-json 驱动（见 docs/claude-sdk.md）
// 订阅 token 只由 CLI 持有，位于 CLAUDE_CONFIG_DIR=<configRoot>/<id>
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir, userInfo } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

export class SdkError extends Error {
  constructor(status, type, message, retryAfter = null) {
    super(message)
    this.status = status
    this.type = type
    this.retryAfter = retryAfter
  }
}

const MODEL_RE = /^[\w.:@-]{1,100}$/

// CLI 的 result 出错：API 错误保留上游状态码（4xx、429…），其余（未登录、CLI 故障）为 502
export function cliError(result, retryAfter = null) {
  const text = String(result.result || result.subtype || 'CLI error')
  const status =
    Number(result.api_error_status) || Number(text.match(/API Error: (\d{3})/)?.[1]) || 0
  if (status < 400 || status > 599) {
    return new SdkError(502, 'api_error', text.slice(0, 500))
  }
  let type = 'api_error'
  let message = text
  try {
    const body = JSON.parse(text.slice(text.indexOf('{')))
    type = body.error?.type || type
    message = body.error?.message || message
  } catch {
    // 非 JSON：保留原文
  }
  return new SdkError(status, type, message.slice(0, 500), status === 429 ? retryAfter : null)
}

// CLI 自身不设置的请求体字段，通过 CLAUDE_CODE_EXTRA_BODY 传入
const EXTRA = ['thinking', 'output_config', 'max_tokens', 'stop_sequences', 'tools', 'tool_choice']
const DROP_ENV = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'ANTHROPIC_FOUNDRY_API_KEY',
  'ANTHROPIC_BASE_URL',
  'CLAUDE_CODE_EXTRA_BODY',
  'CLAUDE_CODE_EFFORT_LEVEL',
  'CLAUDE_CODE_USE_BEDROCK',
  'CLAUDE_CODE_USE_VERTEX',
  'CLAUDE_CODE_USE_FOUNDRY',
  'CLAUDE_SDK_KEY'
]

const systemText = (s) => (Array.isArray(s) ? s.map((b) => b.text || '').join('\n\n') : s || '')

// 按会话（system + 第一条消息）生成稳定的 UUID，保持提示缓存前缀
function sessionId(body) {
  const h = createHash('sha256')
    .update(JSON.stringify([body.system ?? '', body.messages[0]]))
    .digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export function validate(body) {
  const last = body?.messages?.at?.(-1)
  if (!last)
    throw new SdkError(400, 'invalid_request_error', 'messages: at least one message is required')
  if (last.role !== 'user') {
    throw new SdkError(400, 'invalid_request_error', 'prefill is not supported by the SDK')
  }
  if (typeof body.model !== 'string' || !MODEL_RE.test(body.model)) {
    throw new SdkError(400, 'invalid_request_error', 'model: invalid or missing')
  }
}

export async function* runMessages({
  accountId,
  body,
  signal,
  claude = 'claude',
  configRoot = '/accounts'
}) {
  validate(body)
  const configDir = join(configRoot, accountId)
  await mkdir(configDir, { recursive: true, mode: 0o700 })
  const tmp = await mkdtemp(join(tmpdir(), 'claude-sdk-'))
  const extra = Object.fromEntries(
    EXTRA.filter((k) => body[k] !== undefined).map((k) => [k, body[k]])
  )
  await writeFile(join(tmp, 'system.md'), systemText(body.system))
  await writeFile(
    join(tmp, 'settings.json'),
    JSON.stringify({ env: { CLAUDE_CODE_EXTRA_BODY: JSON.stringify(extra) } })
  )

  const args = [
    '-p',
    '--model',
    body.model,
    '--input-format',
    'stream-json',
    '--output-format',
    'stream-json',
    '--verbose',
    '--include-partial-messages',
    '--tools',
    '',
    '--system-prompt-file',
    join(tmp, 'system.md'),
    '--settings',
    join(tmp, 'settings.json'),
    '--setting-sources',
    '',
    '--strict-mcp-config',
    '--mcp-config',
    '{"mcpServers":{}}',
    '--disable-slash-commands',
    '--max-turns',
    '1',
    '--permission-mode',
    'dontAsk',
    '--no-session-persistence',
    '--session-id',
    sessionId(body)
  ]
  const env = { ...process.env }
  for (const k of DROP_ENV) delete env[k]
  const user = userInfo().username
  Object.assign(env, {
    CLAUDE_CONFIG_DIR: configDir,
    USER: user,
    LOGNAME: user,
    CLAUDE_CODE_MAX_RETRIES: '0',
    ENABLE_TOOL_SEARCH: 'false',
    DISABLE_AUTO_COMPACT: '1',
    DISABLE_COMPACT: '1',
    CLAUDE_CODE_TOTAL_TOKENS_REMINDER: 'off',
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1',
    CLAUDE_CODE_DISABLE_FILE_MENTIONS: '1',
    DISABLE_AUTOUPDATER: '1',
    DISABLE_FEEDBACK_COMMAND: '1',
    CLAUDE_CODE_DISABLE_TERMINAL_TITLE: '1',
    CLAUDE_CODE_ENTRYPOINT: 'claude-relay-service',
    CLAUDE_CODE_DISABLE_ARTIFACT: '1',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    DISABLE_TELEMETRY: '1',
    DISABLE_ERROR_REPORTING: '1'
  })
  if (body.max_tokens) env.CLAUDE_CODE_MAX_OUTPUT_TOKENS = String(body.max_tokens)

  // 独立进程组（detached）：结束 CLI 时一并结束其所有子进程，不留孤儿进程
  const child = spawn(claude, args, {
    cwd: configDir,
    env,
    detached: true,
    stdio: ['pipe', 'pipe', 'pipe']
  })
  let spawnError = null
  const exited = new Promise((resolve) => {
    child.on('error', (e) => {
      spawnError = e
      resolve(-1)
    })
    child.on('close', resolve)
  })
  const kill = () => {
    try {
      process.kill(-child.pid, 'SIGKILL')
    } catch {
      // 已退出
    }
  }
  signal?.addEventListener('abort', kill, { once: true })
  if (signal?.aborted) kill()
  let stderr = ''
  child.stderr.on('data', (b) => {
    stderr = (stderr + b).slice(-2000)
  })
  child.stdin.on('error', () => {})

  try {
    // 历史消息不触发调用（shouldQuery: false），最后一帧触发调用；写完即关闭 stdin：
    // CLI 会合并 shouldQuery: false 的帧（result 数少于帧数），处理完全部帧后自行退出
    const n = body.messages.length
    body.messages.forEach((m, i) => {
      const frame = { type: m.role, message: { role: m.role, content: m.content } }
      if (i < n - 1) frame.shouldQuery = false
      child.stdin.write(`${JSON.stringify(frame)}\n`)
    })
    child.stdin.end()

    let streamed = false
    let stopped = false
    let failure = null
    let retryAfter = null
    for await (const line of createInterface({ input: child.stdout })) {
      let o
      try {
        o = JSON.parse(line)
      } catch {
        continue
      }
      if (o.type === 'stream_event' && o.event?.type) {
        streamed = true
        yield o.event
        if (o.event.type === 'message_stop') stopped = true
      } else if (o.type === 'rate_limit_event') {
        // 限流窗口的重置时间（秒级时间戳），用作 429 的 retry-after
        const resetsAt = Number(o.rate_limit_info?.resetsAt)
        if (resetsAt > 0) retryAfter = Math.max(1, Math.ceil(resetsAt - Date.now() / 1000))
      } else if (o.type === 'result') {
        if (o.is_error && !stopped) failure = o
        // 有输出之后的 result 属于最后一帧：请求结束
        if (streamed) break
      }
    }
    if (signal?.aborted) throw signal.reason
    if (!stopped) {
      kill()
      const code = await exited
      // 不输出原始内容：可能包含账户信息
      if (stderr) console.error(`[claude-sdk] ${accountId}: ${stderr.split('\n')[0].slice(0, 200)}`)
      if (failure) throw cliError(failure, retryAfter)
      const why = spawnError?.message || `CLI exited (code ${code}) without a response`
      throw new SdkError(502, 'api_error', why.slice(0, 500))
    }
  } finally {
    signal?.removeEventListener('abort', kill)
    kill()
    await rm(tmp, { recursive: true, force: true })
  }
}

// 非流式响应：由 SSE 事件重建完整消息
export async function collectMessage(events) {
  let message = null
  const partial = {}
  for await (const ev of events) {
    if (ev.type === 'message_start') message = { ...ev.message, content: [] }
    else if (ev.type === 'content_block_start') message.content[ev.index] = { ...ev.content_block }
    else if (ev.type === 'content_block_delta') {
      const b = message.content[ev.index]
      const d = ev.delta
      if (d.type === 'text_delta') b.text += d.text
      else if (d.type === 'thinking_delta') b.thinking += d.thinking
      else if (d.type === 'signature_delta') b.signature = d.signature
      else if (d.type === 'input_json_delta')
        partial[ev.index] = (partial[ev.index] || '') + d.partial_json
    } else if (ev.type === 'content_block_stop' && partial[ev.index] !== undefined) {
      message.content[ev.index].input = JSON.parse(partial[ev.index] || '{}')
    } else if (ev.type === 'message_delta') {
      Object.assign(message, ev.delta)
      message.usage = { ...message.usage, ...ev.usage }
    }
  }
  if (!message) throw new SdkError(502, 'api_error', 'empty response from the CLI')
  return message
}
