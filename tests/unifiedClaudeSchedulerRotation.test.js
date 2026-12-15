// The scheduler follows the per-account usage threshold (switchAt), and only when one is set
// (mocks as in tests/unifiedClaudeSchedulerDedicated.test.js)
const mockConfig = { claude: {}, system: { timezoneOffset: 1 } }

jest.mock('../config/config', () => mockConfig)
jest.mock('../src/services/account/claudeAccountService', () => ({
  isAccountRateLimited: jest.fn(),
  isAccountOverloaded: jest.fn(),
  getAccountRateLimitInfo: jest.fn(),
  isAccountModelRateLimited: jest.fn(),
  getAccountModelRateLimitInfo: jest.fn(),
  clearExpiredModelRateLimit: jest.fn(),
  // The real snapshot is covered by tests/claudeWeeklyScopedModels.test.js
  buildClaudeUsageSnapshot: jest.fn((account) => account.usage || null)
}))
jest.mock('../src/services/account/claudeConsoleAccountService', () => ({
  getAccount: jest.fn(),
  isSubscriptionExpired: jest.fn(() => false),
  checkQuotaUsage: jest.fn(),
  isAccountRateLimited: jest.fn(async () => false),
  isAccountQuotaExceeded: jest.fn(async () => false),
  isAccountOverloaded: jest.fn(async () => false)
}))
jest.mock('../src/services/account/bedrockAccountService', () => ({}))
jest.mock('../src/services/account/ccrAccountService', () => ({}))
jest.mock('../src/services/accountGroupService', () => ({
  getGroup: jest.fn(),
  getGroupMembers: jest.fn()
}))
jest.mock('../src/models/redis', () => ({
  getClaudeAccount: jest.fn(),
  getAccountDailyCost: jest.fn()
}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn()
}))
jest.mock('../src/utils/upstreamErrorHelper', () => ({}))

const claudeAccountService = require('../src/services/account/claudeAccountService')
const claudeConsoleAccountService = require('../src/services/account/claudeConsoleAccountService')
const accountGroupService = require('../src/services/accountGroupService')
const redis = require('../src/models/redis')
const { sortAccountsByPriority } = require('../src/utils/commonHelper')
const scheduler = require('../src/services/scheduler/unifiedClaudeScheduler')
const { orderAccounts } = require('../src/services/accountRotationService')

const NOW = Date.parse('2026-12-06T12:00:00Z')
const at = (ms) => new Date(NOW + ms).toISOString()
const H = 3600000
const MODEL = 'claude-sonnet-4-5'

const account = (id, priority, usage, extra = {}) => ({
  id,
  name: id,
  accountId: id,
  accountType: 'claude-official',
  isActive: 'true',
  status: 'active',
  schedulable: 'true',
  priority,
  lastUsedAt: '0',
  usage,
  ...extra
})

const full5h = { fiveHour: { utilization: 100, resetsAt: at(2 * H) } }
// A: 5h window at 84 %, threshold 80 -> excluded
const A = account(
  'A',
  1,
  { fiveHour: { utilization: 84, resetsAt: at(2 * H) } },
  { switchAt: '80' }
)
// B: week at 64 %, reset in 3.5 days (3.5 days elapsed) -> projected 128 %, deprioritized
const B = account('B', 2, { sevenDay: { utilization: 64, resetsAt: at(84 * H) } }, { switchAt: 90 })
// C: healthy
const C = account('C', 3, { fiveHour: { utilization: 10, resetsAt: at(3 * H) } }, { switchAt: 90 })

describe('scheduler and usage threshold (switchAt)', () => {
  let pool
  const byId = () => Object.fromEntries(pool.map((a) => [a.id, a]))
  const spies = []
  const spy = (name, impl) => spies.push(jest.spyOn(scheduler, name).mockImplementation(impl))

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW)
    pool = [A, B, C]
    redis.getClaudeAccount.mockImplementation(async (id) => byId()[id] || null)
    claudeAccountService.isAccountRateLimited.mockResolvedValue(false)
    claudeAccountService.isAccountOverloaded.mockResolvedValue(false)
    claudeAccountService.isAccountModelRateLimited.mockResolvedValue(false)
    spy('isAccountTemporarilyUnavailable', async () => false)
    spy('_getAllAvailableAccounts', async () => pool)
    spy('_getSessionMapping', async () => ({ accountId: 'A', accountType: 'claude-official' }))
    spy('_deleteSessionMapping', async () => {})
    spy('_setSessionMapping', async () => {})
    spy('_extendSessionMappingTTL', async () => {})
  })

  afterEach(() => {
    spies.splice(0).forEach((s) => s.mockRestore())
    jest.restoreAllMocks()
    jest.clearAllMocks()
  })

  describe('no account has switchAt: same choice as before', () => {
    // Full quotas that would exclude every account if a threshold were set
    const X = account('X', 5, full5h, { lastUsedAt: '2026-12-06T10:00:00Z' })
    const Y = account('Y', 1, full5h, { switchAt: '' })
    const Z = account('Z', 5, full5h, { lastUsedAt: '2026-12-06T08:00:00Z' })

    beforeEach(() => {
      pool = [X, Y, Z]
    })

    it('orderAccounts returns exactly sortAccountsByPriority, without reading any quota', async () => {
      expect(await orderAccounts(pool, MODEL)).toEqual(sortAccountsByPriority(pool))
      expect(claudeAccountService.buildClaudeUsageSnapshot).not.toHaveBeenCalled()
      expect(redis.getAccountDailyCost).not.toHaveBeenCalled()
    })

    it('a new session gets the first account of sortAccountsByPriority', async () => {
      scheduler._getSessionMapping.mockResolvedValue(null)
      const expected = sortAccountsByPriority(pool)[0]
      await expect(scheduler.selectAccountForApiKey({ name: 'k' }, 's', MODEL)).resolves.toEqual({
        accountId: expected.id,
        accountType: 'claude-official'
      })
      expect(expected.id).toBe('Y')
    })

    it('a sticky session stays on its account', async () => {
      scheduler._getSessionMapping.mockResolvedValue({
        accountId: 'Z',
        accountType: 'claude-official'
      })
      await expect(scheduler.selectAccountForApiKey({ name: 'k' }, 's', MODEL)).resolves.toEqual({
        accountId: 'Z',
        accountType: 'claude-official'
      })
      expect(scheduler._deleteSessionMapping).not.toHaveBeenCalled()
      expect(claudeAccountService.buildClaudeUsageSnapshot).not.toHaveBeenCalled()
    })
  })

  it('drops excluded accounts, then normal before deprioritized', async () => {
    const ordered = await orderAccounts([A, B, C], MODEL)
    expect(ordered.map((a) => a.id)).toEqual(['C', 'B'])
  })

  it('an account without switchAt is never judged, even next to one that has it', async () => {
    const off = account('O', 9, full5h)
    const ordered = await orderAccounts([off, A, C], MODEL)
    expect(ordered.map((a) => a.id)).toEqual(['C', 'O'])
  })

  it('quota never read, reset passed or invalid: normal, priority alone decides', async () => {
    const neverRead = account('N', 3, null, { switchAt: '90' })
    const resetPassed = account(
      'R',
      1,
      { fiveHour: { utilization: 100, resetsAt: at(-60000) } },
      { switchAt: '90' }
    )
    const invalid = account(
      'I',
      2,
      { fiveHour: { utilization: 'abc', resetsAt: at(H) } },
      { switchAt: '90' }
    )
    const ordered = await orderAccounts([neverRead, resetPassed, invalid], MODEL)
    expect(ordered.map((a) => a.id)).toEqual(['R', 'I', 'N'])
  })

  it('other account types pass through', async () => {
    const bedrock = { id: 'K', accountId: 'K', accountType: 'bedrock', priority: 1, switchAt: 80 }
    await expect(orderAccounts([bedrock], MODEL)).resolves.toEqual([bedrock])
  })

  it('a session bound to an excluded account moves to another one', async () => {
    const result = await scheduler.selectAccountForApiKey({ name: 'k' }, 'sess-1', MODEL)
    expect(result).toEqual({ accountId: 'C', accountType: 'claude-official' })
    expect(scheduler._deleteSessionMapping).toHaveBeenCalledWith('sess-1')
    expect(scheduler._setSessionMapping).toHaveBeenCalledWith('sess-1', 'C', 'claude-official')
  })

  it('a sticky session on a deprioritized account stays there', async () => {
    scheduler._getSessionMapping.mockResolvedValue({
      accountId: 'B',
      accountType: 'claude-official'
    })
    await expect(scheduler.selectAccountForApiKey({ name: 'k' }, 's', MODEL)).resolves.toEqual({
      accountId: 'B',
      accountType: 'claude-official'
    })
    expect(scheduler._deleteSessionMapping).not.toHaveBeenCalled()
  })

  it('a forced session binding is not judged: an excluded account is still used', async () => {
    await expect(
      scheduler.selectAccountForApiKey({ name: 'k' }, null, MODEL, {
        accountId: 'A',
        accountType: 'claude-official'
      })
    ).resolves.toEqual({ accountId: 'A', accountType: 'claude-official' })
  })

  it('a sticky session on a Console account over its daily threshold moves on', async () => {
    const consoleAccount = {
      id: 'K',
      name: 'K',
      isActive: true,
      status: 'active',
      schedulable: true,
      dailyQuota: '10',
      switchAt: '80'
    }
    claudeConsoleAccountService.getAccount.mockResolvedValue(consoleAccount)
    redis.getAccountDailyCost.mockResolvedValue(8.5)
    expect(await scheduler._isAccountAvailable('K', 'claude-console', MODEL)).toBe(false)
    redis.getAccountDailyCost.mockResolvedValue(7.9)
    expect(await scheduler._isAccountAvailable('K', 'claude-console', MODEL)).toBe(true)
  })

  it('group selection drops excluded members and puts deprioritized ones last', async () => {
    accountGroupService.getGroup.mockResolvedValue({ id: 'g', name: 'g', platform: 'claude' })
    accountGroupService.getGroupMembers.mockResolvedValue(['A', 'B', 'C'])
    spy('isAccountRateLimited', async () => false)
    await expect(scheduler.selectAccountFromGroup('g', 'sess', MODEL)).resolves.toMatchObject({
      accountId: 'C'
    })

    pool = [A, B]
    accountGroupService.getGroupMembers.mockResolvedValue(['A', 'B'])
    await expect(scheduler.selectAccountFromGroup('g', null, MODEL)).resolves.toMatchObject({
      accountId: 'B'
    })

    accountGroupService.getGroupMembers.mockResolvedValue(['A'])
    await expect(scheduler.selectAccountFromGroup('g', null, MODEL)).rejects.toThrow(
      'No available accounts in group g'
    )
  })

  it('a key dedicated to A still gets A', async () => {
    await expect(
      scheduler.selectAccountForApiKey({ name: 'k', claudeAccountId: 'A' }, null, MODEL)
    ).resolves.toEqual({ accountId: 'A', accountType: 'claude-official' })
  })

  it('all excluded: the same error as when no account is available', async () => {
    pool = []
    const noAccount = await scheduler
      .selectAccountForApiKey({ name: 'k' }, null, MODEL)
      .catch((e) => e)
    expect(noAccount.message).toMatch(/^No available Claude accounts/)

    pool = [A]
    await expect(scheduler.selectAccountForApiKey({ name: 'k' }, null, MODEL)).rejects.toThrow(
      noAccount.message
    )
  })
})
