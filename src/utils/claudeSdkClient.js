// claude-sdk 容器（docker/claude-sdk）客户端：仅内网访问，用 CLAUDE_SDK_KEY 认证
// 登录接口在容器内最多等待约 45 秒（登录 URL、提交代码后再查询状态）
const AUTH_TIMEOUT_MS = 60000
// Messages 请求：容器自身的超时（CLAUDE_SDK_TIMEOUT_MS）加余量，容器卡死时也不会无限等待
const MESSAGES_MARGIN_MS = 30000
const UNREACHABLE = 'Claude SDK container unreachable'
const TIMED_OUT = 'Claude SDK container timed out'

// 每次调用时读取环境变量（测试可随时修改）
const baseUrl = () => (process.env.CLAUDE_SDK_URL || 'http://claude-sdk:8787').replace(/\/$/, '')
const headers = () => ({
  'content-type': 'application/json',
  'x-api-key': process.env.CLAUDE_SDK_KEY || ''
})
const messagesTimeoutMs = () =>
  (Number(process.env.CLAUDE_SDK_TIMEOUT_MS) || 300000) + MESSAGES_MARGIN_MS

// 网络错误或超时：抛出带 sdkTimeout / sdkUnreachable 标记的错误，由调用方转换状态码
async function call(path, init) {
  try {
    return await fetch(`${baseUrl()}${path}`, { ...init, headers: headers() })
  } catch (cause) {
    const timedOut = cause?.name === 'TimeoutError'
    const error = new Error(timedOut ? TIMED_OUT : UNREACHABLE, { cause })
    error.sdkTimeout = timedOut
    error.sdkUnreachable = !timedOut
    throw error
  }
}

// 管理接口（登录状态等）：返回 { status, data }
async function request(method, path, body) {
  const res = await call(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(AUTH_TIMEOUT_MS)
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { raw: text }
  }
  return { status: res.status, data }
}

// 转发 Messages 请求：返回原始响应（含流）；客户端断开（signal）或超时都会中止
const stream = (path, body, signal) =>
  call(path, {
    method: 'POST',
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(messagesTimeoutMs())])
  })

module.exports = { request, stream, UNREACHABLE, TIMED_OUT }
