// The scheduler picks claude-sdk accounts according to the key's Claude mode
const mockConfig = { claude: {}, system: { timezoneOffset: 1 } }

jest.mock('../config/config', () => mockConfig)
jest.mock('../src/services/account/claudeAccountService', () => ({
  isAccountRateLimited: jest.fn(async () => false),
  isAccountOverloaded: jest.fn(async () => false),
  isAccountModelRateLimited: jest.fn(async () => false),
  clearExpiredModelRateLimit: jest.fn(async () => ({ success: true })),
  buildClaudeUsageSnapshot: jest.fn(() => null)
}))
jest.mock('../src/services/account/claudeConsoleAccountService', () => ({
  getAllAccounts: jest.fn(),
  getAccount: jest.fn(),
  isAccountBlocked: jest.fn(async () => false),
  isSubscriptionExpired: jest.fn(() => false),
  checkQuotaUsage: jest.fn(async () => {}),
  isAccountRateLimited: jest.fn(async () => false),
  isAccountQuotaExceeded: jest.fn(async () => false)
}))
jest.mock('../src/services/account/bedrockAccountService', () => ({
  getAllAccounts: jest.fn(async () => ({ success: true, data: [] }))
}))
jest.mock('../src/services/account/ccrAccountService', () => ({
  getAccount: jest.fn(async (id) =>
    id === 'R' ? { id: 'R', isActive: true, status: 'active', schedulable: true } : null
  ),
  isSubscriptionExpired: jest.fn(() => false),
  checkQuotaUsage: jest.fn(async () => {}),
  isAccountRateLimited: jest.fn(async () => false),
  isAccountQuotaExceeded: jest.fn(async () => false),
  isAccountOverloaded: jest.fn(async () => false)
}))
jest.mock('../src/services/accountGroupService', () => ({
  getGroup: jest.fn(),
  getGroupMembers: jest.fn()
}))
jest.mock('../src/models/redis', () => ({
  getClaudeAccount: jest.fn(),
  getAllClaudeAccounts: jest.fn(),
  getAccountUsageStats: jest.fn(async () => null)
}))
jest.mock('../src/services/account/claudeSdkAccountService', () => ({
  getAccount: jest.fn(),
  getAllAccounts: jest.fn(),
  touchAccount: jest.fn(async () => {})
}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn()
}))
jest.mock('../src/utils/commonHelper', () => ({
  isSchedulable: jest.fn((value) => value !== false && value !== 'false'),
  sortAccountsByPriority: jest.fn((accounts) =>
    [...accounts].sort((a, b) => (a.priority || 50) - (b.priority || 50))
  )
}))
// Accounts set aside: the relay marks them, the scheduler reads them
const mockTempUnavailable = new Set()
jest.mock('../src/utils/upstreamErrorHelper', () => ({
  isTempUnavailable: jest.fn(async (id, type) => mockTempUnavailable.has(`${type}:${id}`)),
  markTempUnavailable: jest.fn(async (id, type) => mockTempUnavailable.add(`${type}:${id}`)),
  parseRetryAfter: () => null
}))
jest.mock('../src/services/apiKeyService', () => ({
  recordUsageWithDetails: jest.fn(async () => ({}))
}))
jest.mock('../src/utils/rateLimitHelper', () => ({ updateRateLimitCounters: jest.fn() }))

const http = require('http')
const redis = require('../src/models/redis')
const consoleService = require('../src/services/account/claudeConsoleAccountService')
const sdkAccountService = require('../src/services/account/claudeSdkAccountService')
const accountGroupService = require('../src/services/accountGroupService')
const { sortAccountsByPriority } = require('../src/utils/commonHelper')
const { runWithClaudeMode } = require('../src/utils/claudeSdkHelper')
const scheduler = require('../src/services/scheduler/unifiedClaudeScheduler')
const relay = require('../src/services/relay/claudeSdkRelayService')

const MODEL = 'claude-sonnet-4-5'
const O = {
  id: 'O',
  name: 'O',
  isActive: 'true',
  status: 'active',
  schedulable: 'true',
  priority: '1'
}
const S = {
  id: 'S',
  name: 'S',
  isActive: true,
  status: 'active',
  schedulable: 'true',
  priority: '2'
}
const C = {
  id: 'C',
  name: 'C',
  isActive: true,
  status: 'active',
  accountType: 'shared',
  schedulable: true,
  priority: '3'
}

const hello = [{ role: 'user', content: 'Hello' }]
// The request as authenticateApiKey leaves it, per key mode
const REQ = {
  direct: { apiKey: {}, body: { messages: hello }, originalUrl: '/api/v1/messages' },
  sdk: {
    apiKey: { claudeMode: 'sdk' },
    body: { messages: hello },
    originalUrl: '/api/v1/messages'
  },
  sdkPrefill: {
    apiKey: { claudeMode: 'sdk' },
    body: { messages: [...hello, { role: 'assistant', content: 'Sure' }] },
    originalUrl: '/api/v1/messages'
  },
  sdkOpenAI: {
    apiKey: { claudeMode: 'sdk' },
    body: { messages: hello },
    originalUrl: '/openai/claude/v1/chat/completions'
  }
}

const inRequest = (mode, fn) => runWithClaudeMode(REQ[mode], fn)
const pick = (mode, key = { name: 'k' }, session = null) =>
  inRequest(mode, () => scheduler.selectAccountForApiKey(key, session, MODEL))
// Pool handed to the priority sort (ids)
const pool = async (mode) => {
  await pick(mode)
  return sortAccountsByPriority.mock.results.at(-1).value.map((a) => a.id)
}

describe('claude-sdk accounts and the Claude mode of the key', () => {
  let sessionSpies = []

  beforeEach(() => {
    redis.getAllClaudeAccounts.mockResolvedValue([O])
    redis.getClaudeAccount.mockImplementation(async (id) => (id === 'O' ? O : null))
    consoleService.getAllAccounts.mockResolvedValue([C])
    consoleService.getAccount.mockImplementation(async (id) => (id === 'C' ? C : null))
    sdkAccountService.getAllAccounts.mockResolvedValue([S])
    sdkAccountService.getAccount.mockImplementation(async (id) => (id === 'S' ? S : null))
    sessionSpies = [
      jest.spyOn(scheduler, '_getSessionMapping').mockResolvedValue(null),
      jest.spyOn(scheduler, '_deleteSessionMapping').mockResolvedValue(),
      jest.spyOn(scheduler, '_setSessionMapping').mockResolvedValue(),
      jest.spyOn(scheduler, '_extendSessionMappingTTL').mockResolvedValue()
    ]
  })

  afterEach(() => {
    mockTempUnavailable.clear()
    sessionSpies.forEach((s) => s.mockRestore())
    jest.clearAllMocks()
  })

  it('key without claudeMode (direct): O and C, as before; SDK accounts never read', async () => {
    expect(await pool('direct')).toEqual(['O', 'C'])
    expect(sdkAccountService.getAllAccounts).not.toHaveBeenCalled()
  })

  it('no request context (background task): as before', async () => {
    await scheduler.selectAccountForApiKey({ name: 'k' }, null, MODEL)
    expect(sortAccountsByPriority.mock.results.at(-1).value.map((a) => a.id)).toEqual(['O', 'C'])
  })

  it('sdk key: S then C, never O', async () => {
    expect(await pool('sdk')).toEqual(['S', 'C'])
    await expect(pick('sdk')).resolves.toEqual({ accountId: 'S', accountType: 'claude-sdk' })
  })

  it('sdk key with prefill: C only', async () => {
    expect(await pool('sdkPrefill')).toEqual(['C'])
  })

  it('sdk key on an OpenAI-format route: falls back to Console', async () => {
    await expect(pick('sdkOpenAI')).resolves.toEqual({
      accountId: 'C',
      accountType: 'claude-console'
    })
  })

  it('inactive, unschedulable or set-aside SDK accounts are left out', async () => {
    sdkAccountService.getAllAccounts.mockResolvedValue([
      S,
      { ...S, id: 'S2', isActive: false },
      { ...S, id: 'S3', schedulable: 'false' },
      { ...S, id: 'S4' }
    ])
    mockTempUnavailable.add('claude-sdk:S4')
    expect(await pool('sdk')).toEqual(['S', 'C'])
  })

  it('sdk key with prefill, only O and S: the usual "no account" error', async () => {
    consoleService.getAllAccounts.mockResolvedValue([])
    await expect(pick('sdkPrefill')).rejects.toThrow(
      `No available Claude accounts support the requested model: ${MODEL}`
    )
  })

  it('session stuck on S, next request with prefill: goes to C', async () => {
    scheduler._getSessionMapping.mockResolvedValue({ accountId: 'S', accountType: 'claude-sdk' })
    await expect(pick('sdkPrefill', { name: 'k' }, 'sess-1')).resolves.toEqual({
      accountId: 'C',
      accountType: 'claude-console'
    })
    expect(scheduler._deleteSessionMapping).toHaveBeenCalledWith('sess-1')
  })

  it('session stuck on S, servable sdk request: keeps S', async () => {
    scheduler._getSessionMapping.mockResolvedValue({ accountId: 'S', accountType: 'claude-sdk' })
    await expect(pick('sdk', { name: 'k' }, 'sess-1')).resolves.toEqual({
      accountId: 'S',
      accountType: 'claude-sdk'
    })
  })

  it('session stuck on S with a direct key: S unavailable', async () => {
    await expect(
      inRequest('direct', () => scheduler._isAccountAvailable('S', 'claude-sdk', MODEL))
    ).resolves.toBe(false)
  })

  it('group {O, S}: S for an sdk key, O for a direct key', async () => {
    accountGroupService.getGroup.mockResolvedValue({ id: 'g', name: 'g', platform: 'claude' })
    accountGroupService.getGroupMembers.mockResolvedValue(['O', 'S'])
    const key = { name: 'k', claudeAccountId: 'group:g' }
    await expect(pick('sdk', key)).resolves.toEqual({ accountId: 'S', accountType: 'claude-sdk' })
    await expect(pick('direct', key)).resolves.toEqual({
      accountId: 'O',
      accountType: 'claude-official'
    })
  })

  it('sdk key with the explicit "ccr," prefix: its CCR sticky session holds', async () => {
    scheduler._getSessionMapping.mockResolvedValue({ accountId: 'R', accountType: 'ccr' })
    const result = await inRequest('sdk', () =>
      scheduler.selectAccountForApiKey({ name: 'k' }, 'sess-1', `ccr,${MODEL}`)
    )
    expect(result).toEqual({ accountId: 'R', accountType: 'ccr' })
    expect(scheduler._deleteSessionMapping).not.toHaveBeenCalled()
  })

  it('a key bound to O still uses O in sdk mode (explicit binding wins)', async () => {
    const spy = jest.spyOn(scheduler, 'isAccountTemporarilyUnavailable').mockResolvedValue(false)
    try {
      await expect(pick('sdk', { name: 'k', claudeAccountId: 'O' })).resolves.toEqual({
        accountId: 'O',
        accountType: 'claude-official'
      })
    } finally {
      spy.mockRestore()
    }
  })

  describe('container failure: the next request goes to the next account', () => {
    const S2 = { ...S, id: 'S2', name: 'S2', priority: '5' }
    const key = { id: 'key-1', name: 'k', claudeAccountId: 'group:g' }
    const send = async () => {
      const { accountId } = await pick('sdk', key)
      return relay.relayRequest({ body: { model: MODEL }, accountId, req: {} })
    }

    beforeEach(() => {
      sdkAccountService.getAccount.mockImplementation(async (id) => ({ S, S2 })[id] || null)
      accountGroupService.getGroup.mockResolvedValue({ id: 'g', name: 'g', platform: 'claude' })
      accountGroupService.getGroupMembers.mockResolvedValue(['S', 'S2'])
    })
    afterEach(() => delete process.env.CLAUDE_SDK_URL)

    it('container answers 502 for S: S2 serves the next request', async () => {
      const urls = []
      let status = 502
      const fake = http.createServer((req, res) => {
        urls.push(req.url)
        req.resume()
        req.on('end', () => {
          res.writeHead(status, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ type: 'message', usage: { input_tokens: 1, output_tokens: 1 } }))
          status = 200
        })
      })
      await new Promise((r) => fake.listen(0, '127.0.0.1', r))
      process.env.CLAUDE_SDK_URL = `http://127.0.0.1:${fake.address().port}`
      try {
        expect((await send()).statusCode).toBe(502)
        expect((await send()).statusCode).toBe(200)
      } finally {
        await new Promise((r) => fake.close(r))
      }
      expect(urls).toEqual(['/a/S/v1/messages', '/a/S2/v1/messages'])
    })

    it('container stopped: clear 502 at once, then S is set aside', async () => {
      process.env.CLAUDE_SDK_URL = 'http://127.0.0.1:1'
      const first = await send()
      expect(first.statusCode).toBe(502)
      expect(JSON.parse(first.body).error.message).toBe('Claude SDK container unreachable')
      await expect(pick('sdk', key)).resolves.toEqual({
        accountId: 'S2',
        accountType: 'claude-sdk'
      })
    })
  })
})
