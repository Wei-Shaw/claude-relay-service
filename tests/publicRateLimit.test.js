jest.mock('../src/utils/logger', () => ({
  api: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
  security: jest.fn()
}))
jest.mock('../src/models/redis', () => ({ getClientSafe: jest.fn(() => ({})) }))
jest.mock('../src/services/userService', () => ({}))
jest.mock('../src/services/apiKeyService', () => ({}))
jest.mock('../src/services/claudeRelayConfigService', () => ({}))

const mockCounts = new Map()
let mockFailWith = null
jest.mock('rate-limiter-flexible', () => ({
  RateLimiterRedis: jest.fn().mockImplementation(({ points }) => ({
    consume: jest.fn(async (key) => {
      if (mockFailWith) {
        throw mockFailWith
      }
      const count = (mockCounts.get(key) || 0) + 1
      mockCounts.set(key, count)
      if (count > points) {
        const rej = { msBeforeNext: 60000 }
        throw rej
      }
      return {}
    })
  }))
}))

const { globalRateLimit } = require('../src/middleware/auth')

function call(ip = '1.2.3.4') {
  const res = {
    statusCode: 200,
    set: jest.fn(),
    status: jest.fn((code) => {
      res.statusCode = code
      return res
    }),
    json: jest.fn(() => res)
  }
  const next = jest.fn()
  return globalRateLimit({ ip }, res, next).then(() => ({ res, next }))
}

describe('globalRateLimit', () => {
  afterEach(() => {
    delete process.env.PUBLIC_RATE_LIMIT_MAX
    mockCounts.clear()
    mockFailWith = null
  })

  it('is disabled by default', async () => {
    for (let i = 0; i < 5; i++) {
      const { next } = await call()
      expect(next).toHaveBeenCalled()
    }
  })

  it('limits requests per IP when PUBLIC_RATE_LIMIT_MAX is set', async () => {
    process.env.PUBLIC_RATE_LIMIT_MAX = '2'
    expect((await call()).next).toHaveBeenCalled()
    expect((await call()).next).toHaveBeenCalled()
    const { res, next } = await call()
    expect(next).not.toHaveBeenCalled()
    expect(res.statusCode).toBe(429)
    expect((await call('5.6.7.8')).next).toHaveBeenCalled()
  })

  it('lets requests through when Redis fails', async () => {
    process.env.PUBLIC_RATE_LIMIT_MAX = '2'
    mockFailWith = new Error('redis down')
    expect((await call()).next).toHaveBeenCalled()
  })
})
