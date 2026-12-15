// 流式请求：上游在发出任何字节前返回错误时，客户端应收到真实状态码和 JSON，而不是 200 + event: error

const http = require('http')
const https = require('https')
const { EventEmitter } = require('events')
const { PassThrough } = require('stream')

// 任意方法都返回 resolved 的 jest.fn，免去逐个 mock
const autoMock = () =>
  new Proxy(
    {},
    {
      get: (target, prop) => {
        if (prop === '__esModule') {
          return false
        }
        if (!(prop in target)) {
          target[prop] = jest.fn().mockResolvedValue(null)
        }
        return target[prop]
      }
    }
  )

jest.mock('../src/utils/logger', () => {
  const noop = jest.fn()
  return new Proxy({}, { get: () => noop })
})
jest.mock('../src/models/redis', () => autoMock())
jest.mock('../src/services/account/claudeAccountService', () => autoMock())
jest.mock('../src/services/scheduler/unifiedClaudeScheduler', () => autoMock())
jest.mock('../src/services/userMessageQueueService', () => autoMock())
jest.mock('../src/utils/upstreamErrorHelper', () => autoMock())

const claudeRelayService = require('../src/services/relay/claudeRelayService')

const ANTHROPIC_400 = JSON.stringify({
  type: 'error',
  error: { type: 'invalid_request_error', message: 'model: invalid model' }
})

// 模拟上游：返回给定状态码和正文
const mockUpstream = (statusCode, body, headers = {}) => {
  jest.spyOn(https, 'request').mockImplementation((options, onResponse) => {
    const req = new EventEmitter()
    req.destroyed = false
    req.write = jest.fn()
    req.destroy = jest.fn()
    req.end = () => {
      const res = new PassThrough()
      res.statusCode = statusCode
      res.headers = headers
      onResponse(res)
      res.end(body)
    }
    return req
  })
}

// 与 src/routes/api.js 一样：先 setHeader 设置 SSE 头，再交给转发服务
const callThroughServer = (streamTransformer = null) =>
  new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      try {
        await claudeRelayService._makeClaudeStreamRequestWithUsageCapture(
          { model: 'claude-sonnet-4-5', stream: true },
          'token',
          null,
          {},
          res,
          jest.fn(),
          'acc-1',
          'claude-official',
          null,
          streamTransformer
        )
      } catch {
        // 上游错误时转发服务会 reject，与路由一致：响应已写完则不再处理
      }
      if (!res.writableEnded) {
        res.end()
      }
    })
    server.listen(0, async () => {
      try {
        const response = await fetch(`http://127.0.0.1:${server.address().port}/`)
        resolve({
          status: response.status,
          contentType: response.headers.get('content-type'),
          body: await response.text()
        })
      } catch (error) {
        reject(error)
      } finally {
        server.close()
      }
    })
  })

describe('claudeRelayService stream: upstream error before first byte', () => {
  beforeEach(() => {
    jest
      .spyOn(claudeRelayService, '_prepareRequestHeadersAndPayload')
      .mockResolvedValue({ bodyString: '{}', headers: {}, toolNameMap: null })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('passes through upstream 400 status and JSON body', async () => {
    mockUpstream(400, ANTHROPIC_400)
    const result = await callThroughServer()
    expect(result.status).toBe(400)
    expect(result.contentType).toMatch(/application\/json/)
    expect(JSON.parse(result.body)).toEqual(JSON.parse(ANTHROPIC_400))
  })

  it('passes through upstream 529 status', async () => {
    const body = JSON.stringify({
      type: 'error',
      error: { type: 'overloaded_error', message: 'Overloaded' }
    })
    mockUpstream(529, body)
    const result = await callThroughServer()
    expect(result.status).toBe(529)
    expect(JSON.parse(result.body)).toEqual(JSON.parse(body))
  })

  it('passes through upstream 429 without reset header', async () => {
    const body = JSON.stringify({
      type: 'error',
      error: { type: 'rate_limit_error', message: 'Rate limited' }
    })
    mockUpstream(429, body)
    const result = await callThroughServer()
    expect(result.status).toBe(429)
    expect(JSON.parse(result.body)).toEqual(JSON.parse(body))
  })

  it('wraps a non-JSON upstream body in an Anthropic error object', async () => {
    mockUpstream(502, '<html>Bad Gateway</html>')
    const result = await callThroughServer()
    expect(result.status).toBe(502)
    expect(JSON.parse(result.body)).toEqual({
      type: 'error',
      error: { type: 'api_error', message: 'Claude API error: 502' }
    })
  })

  it('keeps the SSE error format when a stream transformer is used', async () => {
    mockUpstream(400, ANTHROPIC_400)
    const result = await callThroughServer((chunk) => chunk)
    expect(result.status).toBe(200)
    expect(result.body).toContain('"type":"error"')
  })

  it('keeps an upstream mid-stream error inside the 200 stream', async () => {
    const sse =
      'event: message_start\ndata: {"type":"message_start","message":{"id":"m","usage":{"input_tokens":1}}}\n\n' +
      'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n'
    mockUpstream(200, sse, { 'content-type': 'text/event-stream' })
    const result = await callThroughServer()
    expect(result.status).toBe(200)
    expect(result.contentType).toMatch(/text\/event-stream/)
    expect(result.body).toContain('event: error')
    expect(result.body).toContain('overloaded_error')
  })
})
