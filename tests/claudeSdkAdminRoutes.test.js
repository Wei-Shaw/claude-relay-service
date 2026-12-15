// Admin routes of the claude-sdk accounts, against a fake claude-sdk container
const http = require('http')
const express = require('express')
const request = require('supertest')

const MOCK_ADMIN_TOKEN = 'a'.repeat(40)
const SDK_KEY = 'test-key-not-a-secret'

const mockHashes = new Map()
const mockSets = new Map()
const mockClient = {
  hset: jest.fn(async (key, data) => mockHashes.set(key, { ...mockHashes.get(key), ...data })),
  hgetall: jest.fn(async (key) => ({ ...mockHashes.get(key) })),
  sadd: jest.fn(async (key, id) => mockSets.set(key, new Set([...(mockSets.get(key) || []), id]))),
  srem: jest.fn(async (key, id) => mockSets.get(key)?.delete(id)),
  smembers: jest.fn(async (key) => [...(mockSets.get(key) || [])]),
  get: jest.fn(async () => null),
  set: jest.fn(),
  del: jest.fn(async (...keys) => keys.forEach((k) => mockHashes.delete(k)))
}

jest.mock('../src/models/redis', () => ({
  getSession: jest.fn(async (token) =>
    token === MOCK_ADMIN_TOKEN ? { username: 'admin', loginTime: new Date().toISOString() } : null
  ),
  setSession: jest.fn(async () => {}),
  getClientSafe: () => mockClient
}))
const mockGroups = {
  getAccountGroups: jest.fn(async () => [{ id: 'g1', name: 'Team' }]),
  setAccountGroups: jest.fn(async () => {}),
  removeAccountFromAllGroups: jest.fn(async () => {})
}
jest.mock('../src/services/accountGroupService', () => mockGroups)
jest.mock('../src/services/account/claudeConsoleAccountService', () => ({}))
// real auth.js (for the 401), without the services that start timers when loaded
jest.mock('../src/services/apiKeyService', () => ({}))
jest.mock('../src/services/userService', () => ({}))
jest.mock('../src/services/claudeRelayConfigService', () => ({}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn(),
  security: jest.fn(),
  api: jest.fn()
}))

const app = express()
app.use(express.json())
app.use('/admin/claude-sdk-accounts', require('../src/routes/admin/claudeSdkAccounts'))

const admin = (req) => req.set('Authorization', `Bearer ${MOCK_ADMIN_TOKEN}`)

// Fake container: answers like docker/claude-sdk and slips in tokens, which must not pass
const seen = []
const fake = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (c) => (raw += c))
  req.on('end', () => {
    seen.push({ method: req.method, url: req.url, key: req.headers['x-api-key'], body: raw })
    const send = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    if (req.headers['x-api-key'] !== SDK_KEY) {
      return send(401, { error: 'unauthorized' })
    }
    const m = req.url.match(/^\/auth\/([^/]+)(\/\w+)?$/)
    if (!m) {
      return send(404, { error: 'not found' })
    }
    switch (m[2]) {
      case undefined:
        return send(200, {
          loggedIn: true,
          email: 'user@example.com',
          subscriptionType: 'max',
          accessToken: 'sk-ant-oat-test',
          refreshToken: 'sk-ant-ort-test'
        })
      case '/login':
        return send(200, { url: 'https://claude.ai/oauth/authorize?x', accessToken: 'leak' })
      case '/code':
        return send(200, { loggedIn: true, refreshToken: 'leak' })
      case '/logout':
        return send(200, { loggedIn: false })
      default:
        return send(404, {})
    }
  })
})

beforeAll(async () => {
  await new Promise((resolve) => fake.listen(0, '127.0.0.1', resolve))
  process.env.CLAUDE_SDK_URL = `http://127.0.0.1:${fake.address().port}`
  process.env.CLAUDE_SDK_KEY = SDK_KEY
})
afterAll(async () => {
  delete process.env.CLAUDE_SDK_URL
  delete process.env.CLAUDE_SDK_KEY
  await new Promise((resolve) => fake.close(resolve))
})
beforeEach(() => {
  mockHashes.clear()
  mockSets.clear()
  seen.length = 0
})

const createAccount = async (body = { name: 'Max' }) =>
  (await admin(request(app).post('/admin/claude-sdk-accounts')).send(body)).body.data

describe('CRUD /admin/claude-sdk-accounts', () => {
  it('401 without an admin token', async () => {
    expect((await request(app).get('/admin/claude-sdk-accounts')).status).toBe(401)
    expect((await request(app).get('/admin/claude-sdk-accounts/x/auth')).status).toBe(401)
  })

  it('creates, lists, updates and deletes', async () => {
    const created = await createAccount({ name: 'Max' })
    expect(created).toMatchObject({ name: 'Max', status: 'active', platform: 'claude-sdk' })

    const list = await admin(request(app).get('/admin/claude-sdk-accounts'))
    expect(list.body.data.map((a) => a.id)).toEqual([created.id])

    const put = await admin(request(app).put(`/admin/claude-sdk-accounts/${created.id}`)).send({
      name: 'Max 2'
    })
    expect(put.status).toBe(200)
    expect(put.body.data.name).toBe('Max 2')

    const del = await admin(request(app).delete(`/admin/claude-sdk-accounts/${created.id}`))
    expect(del.status).toBe(200)
    expect((await admin(request(app).get('/admin/claude-sdk-accounts'))).body.data).toEqual([])
  })

  it('400 without a name, 404 for an unknown account', async () => {
    const noName = await admin(request(app).post('/admin/claude-sdk-accounts')).send({})
    expect(noName.status).toBe(400)
    expect(noName.body.code).toBe('ACCOUNT_NAME_REQUIRED')

    const unknown = await admin(request(app).put('/admin/claude-sdk-accounts/missing')).send({
      name: 'x'
    })
    expect(unknown.status).toBe(404)
    expect(unknown.body.code).toBe('CLAUDE_SDK_ACCOUNT_NOT_FOUND')
    expect((await admin(request(app).get('/admin/claude-sdk-accounts/missing/auth'))).status).toBe(
      404
    )
  })
})

describe('scheduling toggle', () => {
  it('flips schedulable', async () => {
    const { id } = await createAccount()
    const off = await admin(request(app).put(`/admin/claude-sdk-accounts/${id}/toggle-schedulable`))
    expect(off.body).toEqual({ success: true, schedulable: false })
    const on = await admin(request(app).put(`/admin/claude-sdk-accounts/${id}/toggle-schedulable`))
    expect(on.body).toEqual({ success: true, schedulable: true })
  })
})

describe('reset status', () => {
  it('clears the temporary unavailability of the account', async () => {
    const helper = require('../src/utils/upstreamErrorHelper')
    const spy = jest.spyOn(helper, 'clearTempUnavailable').mockResolvedValue()
    try {
      const { id } = await createAccount()
      const res = await admin(request(app).post(`/admin/claude-sdk-accounts/${id}/reset-status`))
      expect(res.body).toEqual({ success: true })
      expect(spy).toHaveBeenCalledWith(id, 'claude-sdk')
      const missing = await admin(request(app).post('/admin/claude-sdk-accounts/x/reset-status'))
      expect(missing.status).toBe(404)
    } finally {
      spy.mockRestore()
    }
  })
})

describe('groups of the claude-sdk accounts', () => {
  it('groupIds puts the account in its Claude groups, the list returns groupInfos', async () => {
    const { id } = await createAccount({ name: 'Max', groupIds: ['g1'] })
    expect(mockGroups.setAccountGroups).toHaveBeenCalledWith(id, ['g1'], 'claude')

    const list = await admin(request(app).get('/admin/claude-sdk-accounts'))
    expect(list.body.data[0]).toMatchObject({
      platform: 'claude-sdk',
      groupInfos: [{ id: 'g1', name: 'Team' }]
    })

    mockGroups.setAccountGroups.mockClear()
    await admin(request(app).put(`/admin/claude-sdk-accounts/${id}`)).send({ name: 'Max 2' })
    expect(mockGroups.setAccountGroups).not.toHaveBeenCalled()

    await admin(request(app).delete(`/admin/claude-sdk-accounts/${id}`))
    expect(mockGroups.removeAccountFromAllGroups).toHaveBeenCalledWith(id, 'claude')
  })
})

describe('sign-in relayed to the container', () => {
  it('GET …/auth relays only loggedIn, email, subscriptionType', async () => {
    const { id } = await createAccount()
    const res = await admin(request(app).get(`/admin/claude-sdk-accounts/${id}/auth`))
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      loggedIn: true,
      email: 'user@example.com',
      subscriptionType: 'max'
    })
    expect(seen).toEqual([
      expect.objectContaining({ method: 'GET', url: `/auth/${id}`, key: SDK_KEY })
    ])
  })

  it('login, code and logout relay only their fields', async () => {
    const { id } = await createAccount()
    const base = `/admin/claude-sdk-accounts/${id}/auth`

    const login = await admin(request(app).post(`${base}/login`))
    expect(login.body).toEqual({ url: 'https://claude.ai/oauth/authorize?x' })

    const code = await admin(request(app).post(`${base}/code`)).send({ code: 'abc#def' })
    expect(code.body).toEqual({ loggedIn: true })
    expect(JSON.parse(seen[1].body)).toEqual({ code: 'abc#def' })

    const logout = await admin(request(app).post(`${base}/logout`))
    expect(logout.body).toEqual({ loggedIn: false })
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual([
      `POST /auth/${id}/login`,
      `POST /auth/${id}/code`,
      `POST /auth/${id}/logout`
    ])
  })

  // 502, not 401: the admin would take a 401 for an expired session
  it('container error: 502 with its status', async () => {
    const { id } = await createAccount()
    process.env.CLAUDE_SDK_KEY = 'wrong'
    const res = await admin(request(app).get(`/admin/claude-sdk-accounts/${id}/auth`))
    process.env.CLAUDE_SDK_KEY = SDK_KEY
    expect(res.status).toBe(502)
    expect(res.body).toEqual({
      error: 'Claude SDK container responded 401',
      code: 'CLAUDE_SDK_CONTAINER_ERROR',
      params: { status: 401 }
    })
  })

  it('container unreachable: 502, no hanging request', async () => {
    const { id } = await createAccount()
    const closed = http.createServer()
    await new Promise((resolve) => closed.listen(0, '127.0.0.1', resolve))
    const { port } = closed.address()
    await new Promise((resolve) => closed.close(resolve))

    const url = process.env.CLAUDE_SDK_URL
    process.env.CLAUDE_SDK_URL = `http://127.0.0.1:${port}`
    const res = await admin(request(app).get(`/admin/claude-sdk-accounts/${id}/auth`))
    const login = await admin(request(app).post(`/admin/claude-sdk-accounts/${id}/auth/login`))
    process.env.CLAUDE_SDK_URL = url

    expect(res.status).toBe(502)
    const unreachable = {
      error: 'Claude SDK container unreachable',
      code: 'CLAUDE_SDK_UNREACHABLE'
    }
    expect(res.body).toEqual(unreachable)
    expect(login.status).toBe(502)
    expect(login.body).toEqual(unreachable)
  })
})
