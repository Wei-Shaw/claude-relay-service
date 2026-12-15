// Relay to the claude-sdk container, against a local fake container
const http = require('http')
const express = require('express')
const request = require('supertest')

jest.mock('../src/services/apiKeyService', () => ({
  recordUsageWithDetails: jest.fn(async () => ({ realCost: 0.01, ratedCost: 0.01 }))
}))
jest.mock('../src/utils/rateLimitHelper', () => ({
  updateRateLimitCounters: jest.fn(async () => ({ totalTokens: 0, totalCost: 0 }))
}))
jest.mock('../src/services/account/claudeSdkAccountService', () => ({
  touchAccount: jest.fn(async () => {})
}))
jest.mock('../src/utils/upstreamErrorHelper', () => ({
  markTempUnavailable: jest.fn(async () => ({ success: true })),
  parseRetryAfter: jest.requireActual('../src/utils/upstreamErrorHelper').parseRetryAfter
}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  api: jest.fn()
}))

const apiKeyService = require('../src/services/apiKeyService')
const { updateRateLimitCounters } = require('../src/utils/rateLimitHelper')
const upstreamErrorHelper = require('../src/utils/upstreamErrorHelper')
const sdkRelay = require('../src/services/relay/claudeSdkRelayService')

const SSE = [
  'event: message_start\ndata: {"type":"message_start","message":{"model":"claude-test","usage":{"input_tokens":11,"output_tokens":1,"cache_read_input_tokens":3}}}\n\n',
  'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hello"}}\n\n',
  'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":42}}\n\n',
  'event: message_stop\ndata: {"type":"message_stop"}\n\n'
]
const MESSAGE = {
  id: 'msg_1',
  type: 'message',
  model: 'claude-test',
  content: [{ type: 'text', text: 'Hello' }],
  usage: { input_tokens: 7, output_tokens: 9 }
}

// Behaviour of the fake container, set by each test
let mode = 'ok'
let upstreamClosed = null
const seen = []
const fake = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (c) => (raw += c))
  req.on('end', () => {
    seen.push({ url: req.url, key: req.headers['x-api-key'], body: JSON.parse(raw) })
    if (mode === 'error') {
      res.writeHead(502, { 'content-type': 'application/json' })
      return res.end(
        JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'dead' } })
      )
    }
    if (mode === 'saturated') {
      res.writeHead(529, {
        'content-type': 'application/json',
        'x-claude-sdk-saturated': '1',
        'retry-after': '1'
      })
      return res.end(
        JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'busy' } })
      )
    }
    if (typeof mode === 'number') {
      res.writeHead(mode, { 'content-type': 'application/json', 'retry-after': '30' })
      return res.end(JSON.stringify({ type: 'error', error: { type: 'x', message: 'no' } }))
    }
    if (mode === 'cut') {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.write(SSE[0])
      return setTimeout(() => res.destroy(), 20)
    }
    if (mode === 'hang') {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.write(SSE[0])
      return res.on('close', () => upstreamClosed())
    }
    if (JSON.parse(raw).stream) {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      // Cut in the middle of a line, to check the SSE splitting
      const all = SSE.join('')
      res.write(all.slice(0, 50))
      return setTimeout(() => res.end(all.slice(50)), 10)
    }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(MESSAGE))
  })
})

const app = express()
app.use(express.json())
app.use((req, _res, next) => {
  req.apiKey = { id: 'key-1', name: 'key' }
  req.rateLimitInfo = { id: 'rl' }
  next()
})
app.post('/stream', (req, res) =>
  sdkRelay.relayStream({ body: req.body, apiKey: req.apiKey, accountId: 'acc-1', res, req })
)
app.post('/plain', async (req, res) => {
  const r = await sdkRelay.relayRequest({
    body: req.body,
    apiKey: req.apiKey,
    accountId: 'acc-1',
    req
  })
  res.status(r.statusCode).set(r.headers).send(r.body)
})

beforeAll((done) => {
  fake.listen(0, '127.0.0.1', done)
})
afterAll((done) => {
  fake.closeAllConnections()
  fake.close(done)
})
beforeEach(() => {
  mode = 'ok'
  seen.length = 0
  process.env.CLAUDE_SDK_URL = `http://127.0.0.1:${fake.address().port}`
  process.env.CLAUDE_SDK_KEY = 'sdk-key'
})
afterEach(() => jest.clearAllMocks())

test('stream: events relayed in order, usage from message_delta recorded', async () => {
  const res = await request(app).post('/stream').send({ model: 'm', stream: true, messages: [] })
  expect(res.status).toBe(200)
  expect(res.text).toBe(SSE.join(''))
  expect(seen[0]).toMatchObject({ url: '/a/acc-1/v1/messages', key: 'sdk-key' })
  expect(apiKeyService.recordUsageWithDetails).toHaveBeenCalledTimes(1)
  const [keyId, usage, model, accountId, accountType] =
    apiKeyService.recordUsageWithDetails.mock.calls[0]
  expect([keyId, model, accountId, accountType]).toEqual([
    'key-1',
    'claude-test',
    'acc-1',
    'claude-sdk'
  ])
  expect(usage).toMatchObject({ input_tokens: 11, output_tokens: 42, cache_read_input_tokens: 3 })
  expect(updateRateLimitCounters).toHaveBeenCalledWith(
    { id: 'rl' },
    expect.objectContaining({ inputTokens: 11, outputTokens: 42 }),
    'claude-test',
    'key-1',
    'claude-sdk',
    expect.anything()
  )
})

test('non-stream: body relayed, usage left to the generic api.js path', async () => {
  const res = await request(app).post('/plain').send({ model: 'm', messages: [] })
  expect(res.status).toBe(200)
  expect(res.body).toEqual(MESSAGE)
  expect(apiKeyService.recordUsageWithDetails).not.toHaveBeenCalled()
})

test('client disconnects: the request to the container is aborted', async () => {
  mode = 'hang'
  const closed = new Promise((resolve) => (upstreamClosed = resolve))
  const server = app.listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  const client = http.request({
    port: server.address().port,
    host: '127.0.0.1',
    method: 'POST',
    path: '/stream',
    headers: { 'content-type': 'application/json' }
  })
  client.on('response', (res) => res.once('data', () => client.destroy()))
  client.on('error', () => {})
  client.end(JSON.stringify({ model: 'm', stream: true, messages: [] }))
  await closed
  await new Promise((r) => server.close(r))
  expect(apiKeyService.recordUsageWithDetails).not.toHaveBeenCalled()
})

test.each(['/stream', '/plain'])('%s: container 502 relayed, nothing recorded', async (path) => {
  mode = 'error'
  const res = await request(app)
    .post(path)
    .send({ model: 'm', stream: path === '/stream' })
  expect(res.status).toBe(502)
  expect(res.body).toEqual({ type: 'error', error: { type: 'api_error', message: 'dead' } })
  expect(apiKeyService.recordUsageWithDetails).not.toHaveBeenCalled()
  expect(updateRateLimitCounters).not.toHaveBeenCalled()
  expect(upstreamErrorHelper.markTempUnavailable).toHaveBeenCalledWith(
    'acc-1',
    'claude-sdk',
    502,
    null
  )
})

test.each([
  ['/stream', 401],
  ['/plain', 401],
  ['/stream', 403],
  ['/plain', 403]
])('%s: container %i returned as 502, never taken for an invalid key', async (path, status) => {
  mode = status
  const res = await request(app)
    .post(path)
    .send({ model: 'm', stream: path === '/stream' })
  expect(res.status).toBe(502)
  expect(res.body.error.type).toBe('api_error')
})

test.each([
  ['/stream', 400],
  ['/plain', 400],
  ['/stream', 404],
  ['/plain', 404]
])('%s: API error %i passed through, account untouched', async (path, status) => {
  mode = status
  const res = await request(app)
    .post(path)
    .send({ model: 'm', stream: path === '/stream' })
  expect(res.status).toBe(status)
  expect(res.body.error.message).toBe('no')
  expect(upstreamErrorHelper.markTempUnavailable).not.toHaveBeenCalled()
})

test.each(['/stream', '/plain'])('%s: 429 passed through with retry-after', async (path) => {
  mode = 429
  const res = await request(app)
    .post(path)
    .send({ model: 'm', stream: path === '/stream' })
  expect(res.status).toBe(429)
  expect(res.headers['retry-after']).toBe('30')
  expect(upstreamErrorHelper.markTempUnavailable.mock.calls).toEqual([
    ['acc-1', 'claude-sdk', 429, 30]
  ])
})

test.each(['/stream', '/plain'])('%s: 401 sets the account aside', async (path) => {
  mode = 401
  await request(app)
    .post(path)
    .send({ model: 'm', stream: path === '/stream' })
  expect(upstreamErrorHelper.markTempUnavailable.mock.calls).toEqual([
    ['acc-1', 'claude-sdk', 401, null]
  ])
})

test.each(['/stream', '/plain'])(
  '%s: container saturated, 529 with retry-after, account not set aside',
  async (path) => {
    mode = 'saturated'
    const res = await request(app)
      .post(path)
      .send({ model: 'm', stream: path === '/stream' })
    expect(res.status).toBe(529)
    expect(res.headers['retry-after']).toBe('1')
    expect(res.body.error.type).toBe('overloaded_error')
    expect(upstreamErrorHelper.markTempUnavailable).not.toHaveBeenCalled()
  }
)

test('stream cut after the headers: the client gets an SSE error event', async () => {
  mode = 'cut'
  const res = await request(app).post('/stream').send({ model: 'm', stream: true })
  expect(res.status).toBe(200)
  expect(res.text).toContain(SSE[0])
  expect(res.text).toMatch(/event: error\ndata: .*api_error/)
  expect(apiKeyService.recordUsageWithDetails).not.toHaveBeenCalled()
})

test('non-stream: container stuck past its timeout gives 504, not "unreachable"', async () => {
  mode = 'hang'
  upstreamClosed = () => {}
  process.env.CLAUDE_SDK_TIMEOUT_MS = '-29800' // 余量 30 s - 29.8 s = 200 ms
  try {
    const res = await request(app).post('/plain').send({ model: 'm' })
    expect(res.status).toBe(504)
    expect(res.body.error.message).toBe('Claude SDK container timed out')
    expect(upstreamErrorHelper.markTempUnavailable).toHaveBeenCalledWith('acc-1', 'claude-sdk', 504)
  } finally {
    delete process.env.CLAUDE_SDK_TIMEOUT_MS
  }
})

test.each(['/stream', '/plain'])(
  '%s: container unreachable, Anthropic-format 502',
  async (path) => {
    process.env.CLAUDE_SDK_URL = 'http://127.0.0.1:1'
    const res = await request(app)
      .post(path)
      .send({ model: 'm', stream: path === '/stream' })
    expect(res.status).toBe(502)
    expect(res.body).toEqual({
      type: 'error',
      error: { type: 'api_error', message: 'Claude SDK container unreachable' }
    })
    expect(apiKeyService.recordUsageWithDetails).not.toHaveBeenCalled()
    expect(upstreamErrorHelper.markTempUnavailable).toHaveBeenCalledWith('acc-1', 'claude-sdk', 503)
  }
)

test('count_tokens: 501 not_supported', () => {
  const error = sdkRelay.countTokensUnsupported()
  expect(error.httpStatus).toBe(501)
  expect(error.errorPayload).toEqual({
    error: {
      type: 'not_supported',
      message: 'Token counting is not supported for Claude SDK accounts'
    }
  })
})
