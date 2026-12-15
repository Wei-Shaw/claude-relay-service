// Error codes of the public API stats routes: each response keeps its status and texts, plus `code`
const mockRouter = { get: jest.fn(), post: jest.fn() }

jest.mock('express', () => ({ Router: () => mockRouter }), { virtual: true })

jest.mock('../src/utils/logger', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
  api: jest.fn(),
  security: jest.fn(),
  success: jest.fn()
}))

jest.mock('../src/models/redis', () => ({
  getApiKey: jest.fn(),
  client: {
    get: jest.fn(),
    incr: jest.fn(),
    expire: jest.fn(),
    del: jest.fn(() => Promise.resolve())
  }
}))

jest.mock('../src/services/apiKeyService', () => ({ validateApiKey: jest.fn() }))
jest.mock('../src/services/account/claudeAccountService', () => ({}))
jest.mock('../src/services/account/openaiAccountService', () => ({}))
jest.mock('../src/services/serviceRatesService', () => ({}))
jest.mock('../src/utils/costCalculator', () => ({}))
jest.mock('../src/utils/testPayloadHelper', () => ({}))
jest.mock('../src/services/quotaCardService', () => ({
  redeemCard: jest.fn(),
  getRedemptions: jest.fn()
}))

const redis = require('../src/models/redis')
const quotaCardService = require('../src/services/quotaCardService')
const { CodedError } = require('../src/utils/errorCodes')
require('../src/routes/apiStats')

// Kept before afterEach clears the mocks
const routes = { get: [...mockRouter.get.mock.calls], post: [...mockRouter.post.mock.calls] }

const UUID = '12345678-1234-1234-1234-123456789abc'

function handler(method, path) {
  return routes[method].find((call) => call[0] === path)[1]
}

async function call(method, path, { body = {}, query = {} } = {}) {
  const res = {
    statusCode: 200,
    body: null,
    status: jest.fn((code) => {
      res.statusCode = code
      return res
    }),
    json: jest.fn((payload) => {
      res.body = payload
      return res
    })
  }
  await handler(method, path)({ body, query, ip: '1.2.3.4' }, res)
  return res
}

beforeEach(() => {
  redis.client.get.mockResolvedValue('0')
  redis.client.incr.mockResolvedValue(1)
  redis.client.expire.mockResolvedValue(1)
})

afterEach(() => {
  jest.clearAllMocks()
})

describe('apiStats routes: error codes', () => {
  it('get-key-id without a key', async () => {
    const res = await call('post', '/api/get-key-id')
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'API Key is required',
      message: 'Please provide your API Key',
      code: 'STATS_API_KEY_REQUIRED'
    })
  })

  it('get-key-id with a malformed key', async () => {
    const res = await call('post', '/api/get-key-id', { body: { apiKey: 'x' } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Invalid API key format',
      message: 'API key format is invalid',
      code: 'STATS_API_KEY_INVALID_FORMAT'
    })
  })

  it('user-stats with an unknown apiId', async () => {
    redis.getApiKey.mockResolvedValue({})
    const res = await call('post', '/api/user-stats', { body: { apiId: UUID } })
    expect(res.statusCode).toBe(404)
    expect(res.body).toEqual({
      error: 'API key not found',
      message: 'The specified API key does not exist',
      code: 'STATS_API_KEY_NOT_FOUND'
    })
  })

  it('user-stats with a disabled key keeps keyName and passes it as a param', async () => {
    redis.getApiKey.mockResolvedValue({ isActive: 'false', name: 'team' })
    const res = await call('post', '/api/user-stats', { body: { apiId: UUID } })
    expect(res.statusCode).toBe(403)
    expect(res.body).toEqual({
      error: 'API key is disabled',
      message: 'API Key "team" 已被禁用',
      keyName: 'team',
      code: 'STATS_API_KEY_DISABLED',
      params: { name: 'team' }
    })
  })

  it('batch-stats with too many keys', async () => {
    const res = await call('post', '/api/batch-stats', {
      body: { apiIds: Array.from({ length: 31 }, () => UUID) }
    })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Too many keys',
      message: 'Maximum 30 API keys can be queried at once',
      code: 'STATS_TOO_MANY_KEYS'
    })
  })

  it('redeem-card without a card code', async () => {
    const res = await call('post', '/api/redeem-card', { body: { apiId: UUID } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: '请输入卡号',
      code: 'STATS_CARD_CODE_REQUIRED'
    })
  })

  it('redeem-card passes on the code of a service error', async () => {
    redis.getApiKey.mockResolvedValue({ isActive: 'true', name: 'team' })
    quotaCardService.redeemCard.mockRejectedValue(
      new CodedError('STATS_CARD_NOT_FOUND', '卡号不存在')
    )
    const res = await call('post', '/api/redeem-card', { body: { apiId: UUID, code: 'CC1' } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({ success: false, error: '卡号不存在', code: 'STATS_CARD_NOT_FOUND' })
  })

  it('redeem-card leaves a plain error without code', async () => {
    redis.getApiKey.mockResolvedValue({ isActive: 'true' })
    quotaCardService.redeemCard.mockRejectedValue(new Error('boom'))
    const res = await call('post', '/api/redeem-card', { body: { apiId: UUID, code: 'CC1' } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({ success: false, error: 'boom' })
  })

  it('redemption-history without apiId', async () => {
    const res = await call('get', '/api/redemption-history')
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: '缺少 API ID',
      code: 'STATS_API_ID_REQUIRED'
    })
  })
})

describe('quotaCardService.redeemCard: coded errors, same texts', () => {
  const service = jest.requireActual('../src/services/quotaCardService')

  it.each([
    [null, '卡号不存在', 'STATS_CARD_NOT_FOUND'],
    [{ status: 'used' }, '卡片已使用，无法兑换', 'STATS_CARD_USED'],
    [{ status: 'revoked' }, '卡片已撤销，无法兑换', 'STATS_CARD_REVOKED'],
    [{ status: 'expired' }, '卡片已过期，无法兑换', 'STATS_CARD_STATUS_EXPIRED']
  ])('card %j', async (card, message, code) => {
    jest.spyOn(service, 'getCardByCode').mockResolvedValue(card)
    await expect(service.redeemCard('CC1', UUID)).rejects.toMatchObject({ message, code })
  })

  it('an unknown card status stays a plain error', async () => {
    jest.spyOn(service, 'getCardByCode').mockResolvedValue({ status: 'odd' })
    const error = await service.redeemCard('CC1', UUID).catch((e) => e)
    expect(error.message).toBe('卡片odd，无法兑换')
    expect(error.code).toBeUndefined()
  })
})
