// Claude SDK 模式：API Key 的 claudeMode（direct | sdk）与请求上下文
// direct（缺省）= 现有行为；sdk = 改走官方 CLI（claude-sdk 账户，见 docs/claude-sdk.md）
const { AsyncLocalStorage } = require('async_hooks')

const CLAUDE_MODES = ['direct', 'sdk']
// CLI 按 200K 上下文服务；按 4 个 JSON 字符 ≈ 1 token 粗略估算
const MAX_CONTEXT_TOKENS = 200000
// 容器只实现 Messages API，OpenAI 格式等其他路由不走 SDK
const MESSAGES_ROUTE = /\/v1\/messages(\/count_tokens)?$/

// 字段缺失或未知值一律视为 direct：老 Key 无需迁移
const parseClaudeMode = (value) => (value === 'sdk' ? 'sdk' : 'direct')

// 管理接口校验：未提供（undefined）时不校验
const isValidClaudeMode = (value) => value === undefined || CLAUDE_MODES.includes(value)

const hasRemoteImage = (messages) =>
  messages.some(
    (m) =>
      Array.isArray(m?.content) &&
      m.content.some((block) => block?.type === 'image' && block.source?.type === 'url')
  )

// CLI 无法服务的请求返回原因，可服务返回 null
function sdkUnsupportedReason(body) {
  if (!body || typeof body !== 'object') {
    return null
  }
  const messages = Array.isArray(body.messages) ? body.messages : []
  const tools = Array.isArray(body.tools) ? body.tools : []
  if (messages.at(-1)?.role === 'assistant') {
    return 'prefill'
  }
  if (['tool', 'any'].includes(body.tool_choice?.type)) {
    return 'forced_tool_choice'
  }
  if (tools.some((tool) => tool?.strict === true)) {
    return 'strict_tools'
  }
  if (hasRemoteImage(messages)) {
    return 'remote_image'
  }
  // 图片、文档（base64）不计入文本长度估算
  const size = JSON.stringify([body.system ?? null, messages, tools], (key, value) =>
    value?.type === 'image' || value?.type === 'document' ? null : value
  ).length
  if (size / 4 > MAX_CONTEXT_TOKENS) {
    return 'context_too_large'
  }
  return null
}

const storage = new AsyncLocalStorage()

// 在 authenticateApiKey 末尾调用：只有 sdk 模式的 Key 才建立上下文，direct Key 原样 next()
function runWithClaudeMode(req, next) {
  if (parseClaudeMode(req.apiKey?.claudeMode) !== 'sdk') {
    return next()
  }
  const path = (req.originalUrl || '').split('?')[0]
  const sdkUnsupported = MESSAGES_ROUTE.test(path)
    ? sdkUnsupportedReason(req.body)
    : 'non_messages_route'
  return storage.run({ claudeMode: 'sdk', sdkUnsupported }, next)
}

// 无上下文（direct Key、管理接口、后台任务）返回 null
const getClaudeModeContext = () => storage.getStore() ?? null

/**
 * 当前请求是否允许使用该类型账户
 * - 无上下文（direct）：与原行为一致，claude-sdk 从不参与调度
 * - sdk：只用 claude-sdk（CLI 能服务该请求时）与 claude-console，以及客户端用 "ccr," 前缀指定的 ccr；
 *   claude-official、bedrock 等不参与
 */
function isAccountTypeAllowed(accountType, ctx = getClaudeModeContext()) {
  if (ctx?.claudeMode !== 'sdk') {
    return accountType !== 'claude-sdk'
  }
  if (accountType === 'claude-sdk') {
    return !ctx.sdkUnsupported
  }
  // ccr 只在客户端以 "ccr," 前缀显式指定时调度，属于客户端的选择
  return accountType === 'claude-console' || accountType === 'ccr'
}

module.exports = {
  CLAUDE_MODES,
  parseClaudeMode,
  isValidClaudeMode,
  sdkUnsupportedReason,
  runWithClaudeMode,
  getClaudeModeContext,
  isAccountTypeAllowed
}
