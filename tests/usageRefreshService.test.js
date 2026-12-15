// Background quota refresh: only for accounts with a usage threshold, never started without one
jest.mock('../src/utils/logger', () => ({
  info: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}))
jest.mock('../src/models/redis', () => ({ getAllClaudeAccounts: jest.fn() }))
jest.mock('../src/services/account/claudeAccountService', () => ({
  fetchOAuthUsage: jest.fn(),
  updateClaudeUsageSnapshot: jest.fn()
}))
jest.mock('../src/services/account/claudeConsoleAccountService', () => ({}))

const account = (id, extra = {}) => ({
  id,
  isActive: 'true',
  status: 'active',
  accessToken: 'encrypted',
  scopes: 'user:inference user:profile',
  switchAt: '90',
  ...extra
})

describe('usageRefreshService', () => {
  let redis
  let claudeAccountService
  let service

  beforeEach(() => {
    jest.resetModules()
    redis = require('../src/models/redis')
    claudeAccountService = require('../src/services/account/claudeAccountService')
    service = require('../src/services/usageRefreshService')
  })

  afterEach(() => {
    service.stop()
    jest.clearAllMocks()
    jest.useRealTimers()
  })

  it('refreshes then saves the usage of each live account with a threshold', async () => {
    redis.getAllClaudeAccounts.mockResolvedValue([
      account('a'),
      account('noThreshold', { switchAt: '' }),
      account('inactive', { isActive: 'false' }),
      account('error', { status: 'error' }),
      account('noToken', { accessToken: '' }),
      account('setupToken', { scopes: 'user:inference' }),
      account('b')
    ])
    claudeAccountService.fetchOAuthUsage.mockImplementation(async (id) => ({ id }))

    const result = await service.refreshOnce()

    expect(claudeAccountService.fetchOAuthUsage.mock.calls.map((c) => c[0])).toEqual(['a', 'b'])
    expect(claudeAccountService.updateClaudeUsageSnapshot).toHaveBeenCalledWith('a', { id: 'a' })
    expect(claudeAccountService.updateClaudeUsageSnapshot).toHaveBeenCalledWith('b', { id: 'b' })
    expect(result).toEqual({ watched: 6, refreshed: 2, failed: 0 })
  })

  it('skips an account read less than 5 minutes ago', async () => {
    const recent = new Date(Date.now() - 2 * 60 * 1000).toISOString()
    const old = new Date(Date.now() - 6 * 60 * 1000).toISOString()
    redis.getAllClaudeAccounts.mockResolvedValue([
      account('fresh', { claudeUsageUpdatedAt: recent }),
      account('stale', { claudeUsageUpdatedAt: old })
    ])
    claudeAccountService.fetchOAuthUsage.mockResolvedValue({})

    const result = await service.refreshOnce()

    expect(claudeAccountService.fetchOAuthUsage.mock.calls.map((c) => c[0])).toEqual(['stale'])
    expect(result).toMatchObject({ refreshed: 1, failed: 0 })
  })

  it("goes on after one account's error", async () => {
    redis.getAllClaudeAccounts.mockResolvedValue([account('a'), account('b'), account('c')])
    claudeAccountService.fetchOAuthUsage.mockImplementation(async (id) => {
      if (id === 'a') {
        throw new Error('down')
      }
      return id === 'b' ? null : {}
    })

    const result = await service.refreshOnce()

    expect(claudeAccountService.updateClaudeUsageSnapshot).toHaveBeenCalledTimes(1)
    expect(claudeAccountService.updateClaudeUsageSnapshot).toHaveBeenCalledWith('c', {})
    expect(result).toMatchObject({ refreshed: 1, failed: 2 })
  })

  it('does not start when no account has a threshold', async () => {
    redis.getAllClaudeAccounts.mockResolvedValue([
      account('a', { switchAt: undefined }),
      account('b', { switchAt: '' })
    ])
    await service.startIfNeeded()
    expect(service.isRunning()).toBe(false)
    expect(claudeAccountService.fetchOAuthUsage).not.toHaveBeenCalled()
  })

  it('starts when one account has a threshold, every 5 minutes', async () => {
    jest.useFakeTimers()
    redis.getAllClaudeAccounts.mockResolvedValue([account('a')])
    claudeAccountService.fetchOAuthUsage.mockResolvedValue({})

    await service.startIfNeeded()
    expect(service.isRunning()).toBe(true)
    await jest.advanceTimersByTimeAsync(5 * 60 * 1000)
    expect(claudeAccountService.fetchOAuthUsage).toHaveBeenCalledTimes(1)
  })

  it('stops by itself once the last threshold is cleared', async () => {
    jest.useFakeTimers()
    redis.getAllClaudeAccounts.mockResolvedValue([])
    service.start({ intervalMs: 1000 })
    await jest.advanceTimersByTimeAsync(1000)
    expect(service.isRunning()).toBe(false)

    await jest.advanceTimersByTimeAsync(5000)
    expect(redis.getAllClaudeAccounts).toHaveBeenCalledTimes(1)
  })

  it('start() twice keeps a single timer', async () => {
    jest.useFakeTimers()
    redis.getAllClaudeAccounts.mockResolvedValue([account('a', { accessToken: '' })])
    service.start({ intervalMs: 1000 })
    service.start({ intervalMs: 1000 })
    await jest.advanceTimersByTimeAsync(1000)
    expect(redis.getAllClaudeAccounts).toHaveBeenCalledTimes(1)
  })
})
