import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createServer } from '../server.mjs'
import { FAKE, tmpRoot, alive, waitFor, readPid, sleep } from './helpers.mjs'

const KEY = 'test-key-not-a-secret-0123456789abcdef'
const configRoot = tmpRoot()
let server
let base

before(async () => {
  server = createServer({ key: KEY, claude: FAKE, configRoot, timeoutMs: 1000 })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
})
after(() => server.close())

const call = (path, { body, key = KEY, method } = {}) =>
  fetch(base + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(key ? { 'x-api-key': key } : {}) },
    body: body && JSON.stringify(body)
  })
const msg = (text, extra = {}) => ({
  model: 'claude-opus-5-5',
  max_tokens: 100,
  messages: [{ role: 'user', content: [{ type: 'text', text }] }],
  ...extra
})
// Raw path, without fetch normalisation ("../" would be resolved before sending)
const raw = (path) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      base + '/',
      { path, method: 'GET', headers: { 'x-api-key': KEY } },
      (res) => {
        res.resume()
        resolve(res.statusCode)
      }
    )
    req.on('error', reject)
    req.end()
  })

test('/health answers without a key', async () => {
  const r = await call('/health', { key: null })
  assert.equal(r.status, 200)
  assert.deepEqual(await r.json(), { status: 'ok' })
})

test('no key or a wrong key: 401', async () => {
  for (const key of [null, 'wrong']) {
    const r = await call('/a/acc1/v1/messages', { body: msg('hello'), key })
    assert.equal(r.status, 401)
    assert.equal((await r.json()).error.type, 'authentication_error')
  }
  assert.equal((await call('/auth/acc1', { key: null })).status, 401)
  const bearer = await fetch(base + '/auth/acc1', { headers: { authorization: `Bearer ${KEY}` } })
  assert.equal(bearer.status, 200)
})

test('invalid id: 400', async () => {
  assert.equal(await raw('/a/../x/v1/messages'), 400)
  assert.equal(await raw('/auth/..%2Fx'), 400)
  assert.equal(await raw('/auth/a.b'), 400)
})

test('non-stream: JSON message with text, tool_use, usage and stop_reason from the CLI', async () => {
  const r = await call('/a/acc1/v1/messages', { body: msg('tool') })
  assert.equal(r.status, 200)
  const m = await r.json()
  assert.equal(m.type, 'message')
  assert.equal(m.role, 'assistant')
  assert.match(m.content[0].text, /^dir:.*acc1 frames:1$/)
  assert.deepEqual(m.content[1], {
    type: 'tool_use',
    id: 'toolu_fake',
    name: 'get_weather',
    input: { city: 'Paris' }
  })
  assert.equal(m.stop_reason, 'tool_use')
  assert.equal(m.usage.input_tokens, 11)
  assert.equal(m.usage.output_tokens, 42)
})

test('history goes as frames, the answer comes from the last one', async () => {
  const body = msg('hello')
  body.messages = [
    { role: 'user', content: 'a' },
    { role: 'assistant', content: 'b' },
    { role: 'user', content: 'c' }
  ]
  const m = await (await call('/a/acc1/v1/messages', { body })).json()
  assert.match(m.content[0].text, /frames:3$/)
  assert.equal(m.stop_reason, 'end_turn')
})

test('prefill (last message from the assistant): 400 invalid_request_error', async () => {
  const body = msg('a')
  body.messages.push({ role: 'assistant', content: 'Sure' })
  const r = await call('/a/acc1/v1/messages', { body })
  assert.equal(r.status, 400)
  assert.equal((await r.json()).error.type, 'invalid_request_error')
})

test('stream: Anthropic SSE sequence ending with message_stop', async () => {
  const r = await call('/a/acc1/v1/messages', { body: msg('hello', { stream: true }) })
  assert.equal(r.status, 200)
  assert.match(r.headers.get('content-type'), /text\/event-stream/)
  const text = await r.text()
  const events = [...text.matchAll(/^event: (\S+)\ndata: (.*)$/gm)].map((m) => [
    m[1],
    JSON.parse(m[2])
  ])
  assert.equal(events[0][0], 'message_start')
  assert.equal(events.at(-1)[0], 'message_stop')
  for (const [name, data] of events) assert.equal(data.type, name)
  assert.equal(events.find(([n]) => n === 'message_delta')[1].usage.output_tokens, 42)
})

test('multi-message stream ends right after message_stop (CLI merges history frames)', async () => {
  const body = msg('hello', { stream: true })
  body.messages = [
    { role: 'user', content: 'a' },
    { role: 'assistant', content: 'b' },
    { role: 'user', content: 'c' }
  ]
  const started = Date.now()
  const r = await call('/a/acc1/v1/messages', { body })
  const text = await r.text()
  assert.equal(r.status, 200)
  assert.match(text, /event: message_stop/)
  assert.doesNotMatch(text, /event: error/)
  assert.ok(Date.now() - started < 900, 'no wait for the timeout')
})

test('API errors keep their status: 400 and 429 with retry-after', async () => {
  const bad = await call('/a/acc1/v1/messages', { body: msg('badrequest') })
  assert.equal(bad.status, 400)
  assert.equal((await bad.json()).error.type, 'invalid_request_error')
  const limited = await call('/a/acc1/v1/messages', { body: msg('ratelimit') })
  assert.equal(limited.status, 429)
  assert.equal((await limited.json()).error.type, 'rate_limit_error')
  const retryAfter = Number(limited.headers.get('retry-after'))
  assert.ok(retryAfter > 0 && retryAfter <= 60)
})

test('signed-out CLI: 502 Not logged in', async () => {
  const r = await call('/a/acc1/v1/messages', { body: msg('nologin') })
  assert.equal(r.status, 502)
  assert.match((await r.json()).error.message, /Not logged in/)
})

test('invalid model: 400', async () => {
  const r = await call('/a/acc1/v1/messages', { body: msg('hello', { model: 'x; rm -rf /' }) })
  assert.equal(r.status, 400)
})

test('above CLAUDE_SDK_MAX_CONCURRENCY: 529 overloaded_error', async () => {
  const s = createServer({ key: KEY, claude: FAKE, configRoot, timeoutMs: 1000, maxConcurrency: 1 })
  await new Promise((r) => s.listen(0, '127.0.0.1', r))
  const url = `http://127.0.0.1:${s.address().port}/a/busy/v1/messages`
  const post = (text) =>
    fetch(url, { method: 'POST', headers: { 'x-api-key': KEY }, body: JSON.stringify(msg(text)) })
  try {
    const slow = post('sleep')
    await waitFor(() => readPid(configRoot, 'busy'))
    const second = await post('hello')
    assert.equal(second.status, 529)
    assert.equal(second.headers.get('x-claude-sdk-saturated'), '1')
    assert.equal(second.headers.get('retry-after'), '1')
    assert.equal((await second.json()).error.type, 'overloaded_error')
    await slow
    // the slow request is over (timeout): the slot is free again
    assert.equal((await post('hello')).status, 200)
  } finally {
    s.close()
  }
})

test('a client that disconnects frees its concurrency slot', async () => {
  const s = createServer({ key: KEY, claude: FAKE, configRoot, timeoutMs: 5000, maxConcurrency: 1 })
  await new Promise((r) => s.listen(0, '127.0.0.1', r))
  const { port } = s.address()
  try {
    const req = http.request(`http://127.0.0.1:${port}/a/gone/v1/messages`, {
      method: 'POST',
      headers: { 'x-api-key': KEY, 'content-type': 'application/json' }
    })
    req.on('error', () => {})
    req.end(JSON.stringify(msg('sleep')))
    const pid = await waitFor(() => readPid(configRoot, 'gone'))
    req.destroy()
    assert.equal(await waitFor(() => !alive(pid)), true)
    let status = 0
    for (let i = 0; i < 50 && status !== 200; i++) {
      status = (
        await fetch(`http://127.0.0.1:${port}/a/gone2/v1/messages`, {
          method: 'POST',
          headers: { 'x-api-key': KEY },
          body: JSON.stringify(msg('hello'))
        })
      ).status
      if (status !== 200) await sleep(20)
    }
    assert.equal(status, 200)
  } finally {
    s.close()
  }
})

test('CLAUDE_SDK_MAX_CONCURRENCY must be an integer >= 1', () => {
  for (const maxConcurrency of [NaN, 0, 1.5]) {
    assert.throws(() => createServer({ key: KEY, maxConcurrency }), /integer/)
  }
})

test('a CLAUDE_SDK_KEY shorter than 32 characters is refused', () => {
  assert.throws(() => createServer({ key: 'short' }), /32/)
})

test('timeout: 502 api_error and CLI killed', async () => {
  const s = createServer({ key: KEY, claude: FAKE, configRoot, timeoutMs: 200 })
  await new Promise((r) => s.listen(0, '127.0.0.1', r))
  try {
    const r = await fetch(`http://127.0.0.1:${s.address().port}/a/slow/v1/messages`, {
      method: 'POST',
      headers: { 'x-api-key': KEY },
      body: JSON.stringify(msg('sleep'))
    })
    assert.equal(r.status, 502)
    assert.equal((await r.json()).error.type, 'api_error')
    const pids = [readPid(configRoot, 'slow'), readPid(configRoot, 'slow', 'child.pid')]
    assert.ok(pids.every(Boolean))
    assert.equal(await waitFor(() => !pids.some(alive)), true)
  } finally {
    s.close()
  }
})

test('CLI dying without a response: 502 api_error', async () => {
  const r = await call('/a/acc1/v1/messages', { body: msg('die') })
  assert.equal(r.status, 502)
  assert.equal((await r.json()).error.type, 'api_error')
})

test('client cuts the stream: CLI killed', async () => {
  const req = http.request(`${base}/a/cut/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': KEY, 'content-type': 'application/json' }
  })
  req.on('error', () => {})
  req.end(JSON.stringify(msg('sleep', { stream: true })))
  const child = await waitFor(() => readPid(configRoot, 'cut', 'child.pid'))
  const pids = [readPid(configRoot, 'cut'), child]
  assert.ok(pids.every(alive))
  req.destroy()
  assert.equal(await waitFor(() => !pids.some(alive)), true)
})

test('GET /auth: never a token, only loggedIn, email, subscriptionType', async () => {
  const r = await call('/auth/acc1')
  const text = await r.text()
  assert.equal(r.status, 200)
  assert.doesNotMatch(text, /accessToken|refreshToken|sk-ant/)
  assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ['email', 'loggedIn', 'subscriptionType'])
})

test('sign-in: login → url, code → loggedIn, logout → loggedIn false', async () => {
  const login = await (await call('/auth/log1/login', { method: 'POST' })).json()
  assert.match(login.url, /^https:\/\/claude\.ai\/oauth\/authorize/)
  const bad = await call('/auth/log1/code', { body: { code: 'a b' } })
  assert.equal(bad.status, 400)
  const code = await (await call('/auth/log1/code', { body: { code: 'good-code' } })).json()
  assert.deepEqual(code, { loggedIn: true })
  const status = await (await call('/auth/log1')).json()
  assert.deepEqual(status, { loggedIn: true, email: 'test@example.com', subscriptionType: 'max' })
  assert.equal((await call('/auth/log1/code', { body: { code: 'x' } })).status, 409)
  const out = await (await call('/auth/log1/logout', { method: 'POST' })).json()
  assert.deepEqual(out, { loggedIn: false })
})

test('two accounts: two different CLAUDE_CONFIG_DIR', async () => {
  const a = await (await call('/a/acc1/v1/messages', { body: msg('hello') })).json()
  const b = await (await call('/a/acc2/v1/messages', { body: msg('hello') })).json()
  const dir = (m) => m.content[0].text.match(/^dir:(\S+)/)[1]
  assert.equal(dir(a), `${configRoot}/acc1`)
  assert.equal(dir(b), `${configRoot}/acc2`)
  await sleep(0)
})
