// switchAt is stored and edited on OAuth and Console accounts, absent = off; the admin route
// reports the switching state of the accounts that have one
const express = require('express')
const request = require('supertest')

const mockStore = new Map()
const mockHashes = new Map()
const mockClient = {
  hset: jest.fn(async (key, data) => mockHashes.set(key, { ...mockHashes.get(key), ...data })),
  hgetall: jest.fn(async (key) => ({ ...mockHashes.get(key) })),
  sadd: jest.fn(),
  srem: jest.fn()
}

jest.mock('../src/models/redis', () => ({
  getClaudeAccount: jest.fn(async (id) => mockStore.get(id) || {}),
  setClaudeAccount: jest.fn(async (id, data) => mockStore.set(id, { ...data })),
  getAllClaudeAccounts: jest.fn(async () => [...mockStore.values()]),
  getClientSafe: () => mockClient,
  addToIndex: jest.fn(),
  getDateStringInTimezone: () => '2026-12-06',
  getConsoleAccountConcurrency: jest.fn(async () => 0)
}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn()
}))
jest.mock('../src/services/tokenRefreshService', () => ({}))
jest.mock('../src/utils/tokenRefreshLogger', () => ({}))
jest.mock('../src/utils/webhookNotifier', () => ({}))
jest.mock('../src/utils/proxyHelper', () => ({}))
jest.mock('axios', () => ({}))
jest.mock('../src/services/usageRefreshService', () => ({ start: jest.fn() }))
jest.mock('../src/middleware/auth', () => ({ authenticateAdmin: (req, res, next) => next() }))
jest.mock('../src/services/relay/claudeRelayService', () => ({}))
jest.mock('../src/services/accountGroupService', () => ({}))
jest.mock('../src/services/accountTestSchedulerService', () => ({}))
jest.mock('../src/services/apiKeyService', () => ({}))
jest.mock('../src/routes/admin/utils', () => ({
  formatAccountExpiry: jest.fn((account) => account),
  mapExpiryField: jest.fn((updates) => updates)
}))

// The services start a setInterval when loaded: unref it so Jest can exit
const realSetInterval = global.setInterval
global.setInterval = (...args) => realSetInterval(...args).unref()
const claudeAccountService = require('../src/services/account/claudeAccountService')
const claudeConsoleAccountService = require('../src/services/account/claudeConsoleAccountService')
const usageRefreshService = require('../src/services/usageRefreshService')
global.setInterval = realSetInterval

describe('OAuth account', () => {
  it('stores nothing by default, the given value otherwise, and edits or clears it', async () => {
    const byDefault = await claudeAccountService.createAccount({ name: 'a' })
    expect(mockStore.get(byDefault.id).switchAt).toBe('')

    const { id } = await claudeAccountService.createAccount({ name: 'b', switchAt: '80' })
    expect(mockStore.get(id).switchAt).toBe('80')

    await claudeAccountService.updateAccount(id, { switchAt: '95' })
    expect(mockStore.get(id).switchAt).toBe('95')

    await claudeAccountService.updateAccount(id, { switchAt: '' })
    expect(mockStore.get(id).switchAt).toBe('')
  })
})

describe('Console account', () => {
  const key = (id) => `${claudeConsoleAccountService.ACCOUNT_KEY_PREFIX}${id}`
  const base = { name: 'c', apiUrl: 'https://example.invalid', apiKey: 'k' }

  it('stores nothing by default, the given value otherwise, and edits or clears it', async () => {
    const byDefault = await claudeConsoleAccountService.createAccount(base)
    expect(mockHashes.get(key(byDefault.id)).switchAt).toBe('')

    const { id } = await claudeConsoleAccountService.createAccount({ ...base, switchAt: '80' })
    expect(mockHashes.get(key(id)).switchAt).toBe('80')

    await claudeConsoleAccountService.updateAccount(id, { switchAt: '100' })
    expect(mockHashes.get(key(id)).switchAt).toBe('100')

    await claudeConsoleAccountService.updateAccount(id, { name: 'd' })
    expect(mockHashes.get(key(id)).switchAt).toBe('100')

    await claudeConsoleAccountService.updateAccount(id, { switchAt: null })
    expect(mockHashes.get(key(id)).switchAt).toBe('')
  })
})

describe('admin routes', () => {
  const app = express()
  app.use(express.json())

  app.use('/admin', require('../src/routes/admin/claudeAccounts'))
  // Bound to 127.0.0.1: request(server) listens on ::, and the same port may already be taken on
  // 127.0.0.1 by another local process, which then answers in place of the app
  let server
  beforeAll(async () => {
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s))
    })
  })
  afterAll((done) => {
    server.close(done)
  })

  beforeEach(() => {
    mockStore.clear()
    jest.clearAllMocks()
  })

  it('creating with a threshold stores it normalized and starts the usage refresh', async () => {
    const res = await request(server)
      .post('/admin/claude-accounts')
      .send({ name: 'oauth', switchAt: 80 })
    expect(res.status).toBe(200)
    expect(mockStore.get(res.body.data.id).switchAt).toBe('80')
    expect(usageRefreshService.start).toHaveBeenCalledTimes(1)
  })

  it('creating without a threshold does not start the usage refresh', async () => {
    const res = await request(server).post('/admin/claude-accounts').send({ name: 'oauth' })
    expect(res.status).toBe(200)
    expect(usageRefreshService.start).not.toHaveBeenCalled()
  })

  it('GET /claude-accounts/rotation lists only the accounts with a threshold', async () => {
    const resetsAt = new Date(Date.now() + 3600000).toISOString()
    mockStore.set('full', {
      id: 'full',
      switchAt: '80',
      claudeFiveHourUtilization: '85',
      claudeFiveHourResetsAt: resetsAt,
      claudeUsageUpdatedAt: new Date().toISOString()
    })
    mockStore.set('off', { id: 'off', switchAt: '', claudeFiveHourUtilization: '100' })
    claudeConsoleAccountService.getAllAccounts = jest.fn(async () => [])

    const res = await request(server).get('/admin/claude-accounts/rotation')
    expect(res.status).toBe(200)
    expect(Object.keys(res.body.data)).toEqual(['full'])
    expect(res.body.data.full).toMatchObject({
      accountType: 'claude-official',
      state: 'excluded',
      reasonParams: { window: 'fiveHour', percent: 85 },
      switchAt: 80
    })
    expect(res.body.data.full.resumeAt).toBeTruthy()
  })
})
