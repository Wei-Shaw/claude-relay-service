// Usage-based account switching: threshold parsing, quota windows and the pure judgement
jest.mock('../config/config', () => ({ system: { timezoneOffset: 1 } }))
jest.mock('../src/services/account/claudeAccountService', () => ({
  buildClaudeUsageSnapshot: jest.fn()
}))
jest.mock('../src/services/account/claudeConsoleAccountService', () => ({
  getAllAccounts: jest.fn(async () => [])
}))
jest.mock('../src/models/redis', () => ({
  getAllClaudeAccounts: jest.fn(),
  getAccountDailyCost: jest.fn()
}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}))

const claudeAccountService = require('../src/services/account/claudeAccountService')
const redis = require('../src/models/redis')
const {
  STATES,
  RESET_MARGIN_MS,
  SHORT_WINDOW_MAX_SECONDS,
  windowsForClaudeOfficial,
  windowsForConsole,
  judgeAccount,
  getRotationStates
} = require('../src/services/accountRotationService')
const { isValidSwitchAt, parseSwitchAt, formatSwitchAt } = require('../src/utils/switchAtHelper')

const now = Date.parse('2026-12-06T12:00:00Z')
const H = 3600 * 1000
const D = 24 * H
const at = (ms) => new Date(now + ms).toISOString()
const fiveHour = (utilization, resetsAt) => ({
  label: 'fiveHour',
  utilization,
  resetsAt,
  lengthSeconds: 18000,
  model: null
})
const week = (utilization, resetsAt, label = 'sevenDay', model = null) => ({
  label,
  utilization,
  resetsAt,
  lengthSeconds: 604800,
  model
})

describe('switchAt threshold', () => {
  it.each([undefined, null, '', 1, 80, 100, '90'])('accepts %p', (value) => {
    expect(isValidSwitchAt(value)).toBe(true)
  })

  it.each([0, 101, 85.5, true, 'abc', ' ', {}])('rejects %p', (value) => {
    expect(isValidSwitchAt(value)).toBe(false)
  })

  it('reads unset or invalid values as off (null), never as 0', () => {
    expect(parseSwitchAt(undefined)).toBeNull()
    expect(parseSwitchAt('')).toBeNull()
    expect(parseSwitchAt('abc')).toBeNull()
    expect(parseSwitchAt(150)).toBeNull()
    expect(parseSwitchAt('80')).toBe(80)
    expect(parseSwitchAt(100)).toBe(100)
  })

  it('stores an empty string when off', () => {
    expect(formatSwitchAt(null)).toBe('')
    expect(formatSwitchAt('')).toBe('')
    expect(formatSwitchAt(' 90 ')).toBe('90')
    expect(formatSwitchAt(80)).toBe('80')
  })
})

describe('judgeAccount', () => {
  it('exports its constants', () => {
    expect(RESET_MARGIN_MS).toBe(30000)
    expect(SHORT_WINDOW_MAX_SECONDS).toBe(86400)
  })

  it('no threshold: normal, whatever the windows say', () => {
    const r = judgeAccount({ windows: [fiveHour(100, at(H))], switchAt: null, model: null, now })
    expect(r.state).toBe(STATES.NORMAL)
  })

  it('5h window at 84 %, threshold 80: excluded until reset + 30 s', () => {
    const r = judgeAccount({
      windows: [fiveHour(84, '2026-12-06T14:10:00.000Z')],
      switchAt: 80,
      model: null,
      now
    })
    expect(r.state).toBe(STATES.EXCLUDED)
    expect(r.resumeAt).toBe('2026-12-06T14:10:30.000Z')
    expect(r.reasonParams).toEqual({ window: 'fiveHour', percent: 84 })
  })

  it('5h at 30 %, week at 88 % resetting in 3 h, threshold 90: normal', () => {
    const r = judgeAccount({
      windows: [fiveHour(30, at(2 * H)), week(88, at(3 * H))],
      switchAt: 90,
      model: null,
      now
    })
    expect(r.state).toBe(STATES.NORMAL)
    expect(r.projection).toBeLessThanOrEqual(100)
    expect(r.reasonParams).toBeNull()
  })

  it('week at 60 % on day 2: deprioritized, projected to 210 %', () => {
    const r = judgeAccount({ windows: [week(60, at(5 * D))], switchAt: 90, model: null, now })
    expect(r.state).toBe(STATES.DEPRIORITIZED)
    expect(r.projection).toBeCloseTo(210)
    expect(r.reasonParams).toEqual({ window: 'sevenDay', percent: 210 })
    expect(r.resumeAt).toBeNull()
  })

  it('week at 20 % on day 1: normal, too early to project', () => {
    const r = judgeAccount({ windows: [week(20, at(6.5 * D))], switchAt: 90, model: null, now })
    expect(r.state).toBe(STATES.NORMAL)
    expect(r.projection).toBeNull()
  })

  it('week at 100 %, threshold 100: excluded until reset + 30 s', () => {
    const resetsAt = at(2 * D)
    const r = judgeAccount({ windows: [week(100, resetsAt)], switchAt: 100, model: null, now })
    expect(r.state).toBe(STATES.EXCLUDED)
    expect(r.resumeAt).toBe(new Date(Date.parse(resetsAt) + 30000).toISOString())
  })

  it('a per-model window only counts for its model family', () => {
    const windows = [week(100, at(2 * D), 'Fable', 'Fable')]
    expect(judgeAccount({ windows, switchAt: 90, model: 'claude-opus-5', now }).state).toBe(
      STATES.NORMAL
    )
    const r = judgeAccount({ windows, switchAt: 90, model: 'claude-fable-5', now })
    expect(r.state).toBe(STATES.EXCLUDED)
    expect(r.reasonParams).toEqual({ window: 'Fable', percent: 100 })
  })

  it('a window still counts until 30 s after its reset', () => {
    const windows = [fiveHour(95, at(-10000))]
    expect(judgeAccount({ windows, switchAt: 90, model: null, now }).state).toBe(STATES.EXCLUDED)
    windows[0].resetsAt = at(-31000)
    expect(judgeAccount({ windows, switchAt: 90, model: null, now }).state).toBe(STATES.NORMAL)
  })

  it('an unknown model family ignores per-model windows; allModels counts them all', () => {
    const windows = [week(100, at(2 * D), 'Fable', 'Fable')]
    expect(judgeAccount({ windows, switchAt: 90, model: 'some-model', now }).state).toBe(
      STATES.NORMAL
    )
    expect(judgeAccount({ windows, switchAt: 90, model: null, now }).state).toBe(STATES.NORMAL)
    expect(judgeAccount({ windows, switchAt: 90, model: null, now, allModels: true }).state).toBe(
      STATES.EXCLUDED
    )
  })

  it('no window, a window already reset, or a non-numeric value: normal', () => {
    for (const windows of [
      [],
      [fiveHour(100, at(-60000))],
      [fiveHour(null, at(H)), week('abc', at(D))]
    ]) {
      expect(judgeAccount({ windows, switchAt: 90, model: null, now }).state).toBe(STATES.NORMAL)
    }
  })
})

describe('windowsForClaudeOfficial', () => {
  it('gives the 5h window, the week and one window per model', () => {
    claudeAccountService.buildClaudeUsageSnapshot.mockReturnValue({
      fiveHour: { utilization: 42, resetsAt: '2026-12-06T14:00:00Z' },
      sevenDay: { utilization: 47, resetsAt: '2026-12-10T00:00:00Z' },
      sevenDayOpus: { utilization: 99, resetsAt: null },
      sevenDayScopedModels: [
        { modelName: 'Fable', utilization: 12, resetsAt: '2026-12-11T00:00:00Z' }
      ]
    })
    expect(windowsForClaudeOfficial({ id: 'a' })).toEqual([
      {
        label: 'fiveHour',
        utilization: 42,
        resetsAt: '2026-12-06T14:00:00Z',
        lengthSeconds: 18000,
        model: null
      },
      {
        label: 'sevenDay',
        utilization: 47,
        resetsAt: '2026-12-10T00:00:00Z',
        lengthSeconds: 604800,
        model: null
      },
      {
        label: 'Fable',
        utilization: 12,
        resetsAt: '2026-12-11T00:00:00Z',
        lengthSeconds: 604800,
        model: 'Fable'
      }
    ])
  })

  it('gives [] when the usage was never read', () => {
    claudeAccountService.buildClaudeUsageSnapshot.mockReturnValue(null)
    expect(windowsForClaudeOfficial({ id: 'a' })).toEqual([])
  })
})

describe('windowsForConsole', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(new Date('2026-12-06T12:00:00Z')))
  afterEach(() => jest.useRealTimers())

  it('gives a daily window at 21 %', async () => {
    redis.getAccountDailyCost.mockResolvedValue(2.1)
    const windows = await windowsForConsole({ id: 'c', dailyQuota: '10', quotaResetTime: '06:00' })
    expect(redis.getAccountDailyCost).toHaveBeenCalledWith('c')
    expect(windows).toHaveLength(1)
    // the daily cost is counted per date: next midnight at UTC+1 = 23:00 UTC (not quotaResetTime)
    expect(windows[0]).toMatchObject({
      label: 'daily',
      lengthSeconds: 86400,
      model: null,
      resetsAt: '2026-12-06T23:00:00.000Z'
    })
    expect(windows[0].utilization).toBeCloseTo(21)
  })

  it('gives [] without a daily quota', async () => {
    expect(await windowsForConsole({ id: 'c', dailyQuota: '0' })).toEqual([])
  })
})

describe('getRotationStates', () => {
  it('lists accounts with a threshold, judges every window, and survives one failure', async () => {
    const resetsAt = new Date(Date.now() + 3600000).toISOString()
    redis.getAllClaudeAccounts.mockResolvedValue([
      { id: 'fable', switchAt: '90' },
      { id: 'broken', switchAt: '80' },
      { id: 'off', switchAt: '' }
    ])
    claudeAccountService.buildClaudeUsageSnapshot.mockImplementation((a) => {
      if (a.id === 'broken') {
        throw new Error('bad snapshot')
      }
      return { sevenDayScopedModels: [{ modelName: 'Fable', utilization: 95, resetsAt }] }
    })
    const states = await getRotationStates()
    expect(Object.keys(states)).toEqual(['fable', 'broken'])
    expect(states.fable).toMatchObject({ state: STATES.EXCLUDED, switchAt: 90 })
    expect(states.broken).toMatchObject({ state: STATES.NORMAL, switchAt: 80, windows: [] })
  })
})
