// claude-sdk 账户转发：请求发往 claude-sdk 容器，由官方 CLI 调用 Anthropic
// 流式请求的 usage 在此记录；非流式响应交给 api.js 的通用逻辑记录（accountType 'claude-sdk'）
const claudeSdkClient = require('../../utils/claudeSdkClient')
const claudeSdkAccountService = require('../account/claudeSdkAccountService')
const apiKeyService = require('../apiKeyService')
const { updateRateLimitCounters } = require('../../utils/rateLimitHelper')
const { createRequestDetailMeta } = require('../../utils/requestDetailHelper')
const upstreamErrorHelper = require('../../utils/upstreamErrorHelper')
const logger = require('../../utils/logger')

const ACCOUNT_TYPE = 'claude-sdk'
const anthropicError = (message) => ({ type: 'error', error: { type: 'api_error', message } })
const messagesPath = (accountId) => `/a/${encodeURIComponent(accountId)}/v1/messages`
// 响应头已发出后的错误：以 SSE error 事件结束流
const sseError = (res, message) => {
  if (!res.writableEnded) {
    res.write(`event: error\ndata: ${JSON.stringify(anthropicError(message))}\n\n`)
    res.end()
  }
}

// 客户端断开时中止对容器的请求（容器随即结束 CLI 进程）
function abortOnClientClose(res) {
  const controller = new AbortController()
  res.on('close', () => {
    if (!res.writableFinished) {
      controller.abort()
    }
  })
  return controller
}

// fetch 失败：客户端已断开（无需响应）、容器超时（504）或不可达（502），后两者暂时排除账户
async function upstreamFailure(error, signal, accountId) {
  if (signal.aborted) {
    return null
  }
  // 读取响应体时超时，错误不经过 claudeSdkClient 的包装
  const timedOut = error.sdkTimeout || error.name === 'TimeoutError'
  const message = timedOut ? claudeSdkClient.TIMED_OUT : claudeSdkClient.UNREACHABLE
  logger.error('❌ Claude SDK container:', error.message)
  await upstreamErrorHelper
    .markTempUnavailable(accountId, ACCOUNT_TYPE, timedOut ? 504 : 503)
    .catch(() => {})
  return { statusCode: timedOut ? 504 : 502, body: anthropicError(message) }
}

// 容器返回错误（容器保留 Anthropic API 的状态码）：
// - 400、404、413 等请求本身的错误：原样返回，不影响账户
// - 429（带 retry-after）、5xx：原样返回，账户暂时排除
// - 401/403：容器密钥不一致或订阅凭据失效，与客户端的 API Key 无关，返回 502 并排除账户
async function upstreamError(upstream, text, accountId) {
  const { status } = upstream
  const retryAfter = upstreamErrorHelper.parseRetryAfter(Object.fromEntries(upstream.headers))
  // 容器自身并发已满：账户本身正常，不排除，只把 529 与 retry-after 交给客户端
  if (upstream.headers.get('x-claude-sdk-saturated') === '1') {
    logger.warn(`⚠️ Claude SDK container saturated (account ${accountId} not set aside)`)
    return { statusCode: 529, text, headers: { 'retry-after': String(retryAfter || 1) } }
  }
  if (status === 401 || status === 403 || status === 429 || status >= 500) {
    await upstreamErrorHelper
      .markTempUnavailable(accountId, ACCOUNT_TYPE, status, status === 429 ? retryAfter : null)
      .catch(() => {})
  }
  if (status === 401 || status === 403) {
    logger.error(`❌ Claude SDK container returned ${status} for account ${accountId}`)
    return { statusCode: 502, text: JSON.stringify(anthropicError('Claude SDK container error')) }
  }
  const headers = status === 429 && retryAfter ? { 'retry-after': String(retryAfter) } : {}
  return { statusCode: status, text, headers }
}

async function recordUsage({ usage, model, apiKey, accountId, req, body, stream, statusCode }) {
  if (!usage || usage.input_tokens === undefined || usage.output_tokens === undefined) {
    logger.warn('⚠️ Claude SDK response without usage, nothing recorded')
    return
  }
  try {
    const costs = await apiKeyService.recordUsageWithDetails(
      apiKey.id,
      usage,
      model,
      accountId,
      ACCOUNT_TYPE,
      createRequestDetailMeta(req, { requestBody: body, stream, statusCode })
    )
    await updateRateLimitCounters(
      req?.rateLimitInfo,
      {
        inputTokens: usage.input_tokens || 0,
        outputTokens: usage.output_tokens || 0,
        cacheCreateTokens: usage.cache_creation_input_tokens || 0,
        cacheReadTokens: usage.cache_read_input_tokens || 0
      },
      model,
      apiKey.id,
      ACCOUNT_TYPE,
      costs
    )
    await claudeSdkAccountService.touchAccount(accountId)
  } catch (error) {
    logger.error('❌ Failed to record Claude SDK usage:', error)
  }
}

// 从 SSE 的 data 行读取 usage：message_start 给出初值，message_delta 补全
function usageCapture() {
  let buffer = ''
  const state = { usage: null, model: 'unknown' }
  const line = (text) => {
    if (!text.startsWith('data:')) {
      return
    }
    try {
      const event = JSON.parse(text.slice(5).trim())
      if (event.type === 'message_start' && event.message) {
        state.usage = { ...event.message.usage }
        state.model = event.message.model || state.model
      } else if (event.type === 'message_delta' && event.usage) {
        state.usage = { ...state.usage, ...event.usage }
      }
    } catch {
      // 非 JSON 行（ping 等）忽略
    }
  }
  return {
    state,
    push(chunk) {
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop()
      lines.forEach(line)
    }
  }
}

async function relayStream({ body, apiKey, accountId, res, req }) {
  const controller = abortOnClientClose(res)
  let upstream
  try {
    upstream = await claudeSdkClient.stream(messagesPath(accountId), body, controller.signal)
  } catch (error) {
    const failure = await upstreamFailure(error, controller.signal, accountId)
    if (failure && !res.headersSent) {
      res.status(failure.statusCode).json(failure.body)
    } else if (failure) {
      sseError(res, failure.body.error.message)
    }
    return
  }

  if (upstream.status !== 200) {
    const failure = await upstreamError(upstream, await upstream.text().catch(() => ''), accountId)
    if (!res.headersSent) {
      res
        .status(failure.statusCode)
        .set(failure.headers || {})
        .type('application/json')
      res.send(failure.text)
    } else {
      sseError(res, `Claude SDK error ${failure.statusCode}`)
    }
    return
  }

  if (!res.headersSent) {
    res.status(200)
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
  }
  const capture = usageCapture()
  const decoder = new TextDecoder()
  try {
    for await (const chunk of upstream.body) {
      capture.push(decoder.decode(chunk, { stream: true }))
      res.write(chunk)
    }
  } catch (error) {
    if (!controller.signal.aborted) {
      logger.error('❌ Claude SDK stream interrupted:', error.message)
      sseError(res, 'Claude SDK stream interrupted')
      return
    }
  }
  if (controller.signal.aborted) {
    return
  }
  res.end()
  await recordUsage({
    ...capture.state,
    apiKey,
    accountId,
    req,
    body,
    stream: true,
    statusCode: 200
  })
}

async function relayRequest({ body, accountId, req }) {
  const controller = req?.res ? abortOnClientClose(req.res) : new AbortController()
  const headers = { 'Content-Type': 'application/json' }
  let upstream
  let text
  try {
    upstream = await claudeSdkClient.stream(messagesPath(accountId), body, controller.signal)
    text = await upstream.text()
  } catch (error) {
    const failure = (await upstreamFailure(error, controller.signal, accountId)) || {
      statusCode: 499,
      body: anthropicError('Client closed request')
    }
    return {
      statusCode: failure.statusCode,
      headers,
      body: JSON.stringify(failure.body),
      accountId
    }
  }

  if (upstream.status === 200) {
    await claudeSdkAccountService.touchAccount(accountId).catch(() => {})
    return { statusCode: 200, headers, body: text, accountId }
  }
  const failure = await upstreamError(upstream, text, accountId)
  return {
    statusCode: failure.statusCode,
    headers: { ...headers, ...failure.headers },
    body: failure.text,
    accountId
  }
}

// count_tokens 不支持：与 CCR 账户相同的 501 not_supported
const countTokensUnsupported = () => {
  const message = 'Token counting is not supported for Claude SDK accounts'
  return Object.assign(new Error(message), {
    httpStatus: 501,
    errorPayload: { error: { type: 'not_supported', message } }
  })
}

module.exports = { relayStream, relayRequest, countTokensUnsupported }
