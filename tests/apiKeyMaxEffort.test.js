// 管理后台创建 / 修改 API Key 的 maxEffort 字段，以及认证中间件按 Key 压低请求体
const mockRouter = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  patch: jest.fn(),
  delete: jest.fn()
}

jest.mock('express', () => ({ Router: () => mockRouter }), { virtual: true })
jest.mock('../src/middleware/auth', () => ({ authenticateAdmin: jest.fn() }))
jest.mock('../src/services/apiKeyService', () => ({
  updateApiKey: jest.fn(),
  generateApiKey: jest.fn()
}))
jest.mock('../src/models/redis', () => ({}))
jest.mock('../src/utils/logger', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
  success: jest.fn()
}))
jest.mock('../src/utils/costCalculator', () => ({}))
jest.mock('../config/config', () => ({ system: { timezoneOffset: 8 } }), { virtual: true })
jest.mock('../src/services/requestBodyRuleService', () => ({
  validateAndNormalizeRules: (rules) => ({ valid: true, rules })
}))

const apiKeyService = require('../src/services/apiKeyService')
require('../src/routes/admin/apiKeys')

const ERROR_BODY = {
  error: 'Max effort must be one of low, medium, high, xhigh or max',
  code: 'MAX_EFFORT_INVALID'
}

const handler = (method, path) => mockRouter[method].mock.calls.find((c) => c[0] === path).at(-1)

const response = () => {
  const res = { statusCode: 200, body: null }
  res.status = jest.fn((code) => ((res.statusCode = code), res))
  res.json = jest.fn((body) => ((res.body = body), res))
  return res
}

describe('admin API key routes: maxEffort', () => {
  beforeEach(() => {
    apiKeyService.updateApiKey.mockReset().mockResolvedValue()
    apiKeyService.generateApiKey.mockReset().mockResolvedValue({ id: 'k1', apiKey: 'cr_x' })
  })

  it.each([
    ['post', '/api-keys', {}, { name: 'k' }],
    ['post', '/api-keys/batch', {}, { baseName: 'k', count: 2 }],
    ['put', '/api-keys/:keyId', { keyId: 'k1' }, {}]
  ])('%s %s: 400 with its code for an unknown value', async (method, path, params, body) => {
    const res = response()
    await handler(method, path)({ params, body: { ...body, maxEffort: 'turbo' } }, res)
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual(ERROR_BODY)
    expect(apiKeyService.generateApiKey).not.toHaveBeenCalled()
    expect(apiKeyService.updateApiKey).not.toHaveBeenCalled()
  })

  it('create: passes the max effort to the service', async () => {
    await handler('post', '/api-keys')({ body: { name: 'k', maxEffort: 'high' } }, response())
    expect(apiKeyService.generateApiKey.mock.calls[0][0].maxEffort).toBe('high')
  })

  it('batch create: passes the max effort to every key', async () => {
    await handler('post', '/api-keys/batch')(
      { body: { baseName: 'k', count: 2, maxEffort: 'low' } },
      response()
    )
    expect(apiKeyService.generateApiKey.mock.calls.map((c) => c[0].maxEffort)).toEqual([
      'low',
      'low'
    ])
  })

  it('update: writes the value sent, empty to lift the limit, nothing when absent', async () => {
    const put = handler('put', '/api-keys/:keyId')
    await put({ params: { keyId: 'k1' }, body: { maxEffort: 'xhigh' } }, response())
    await put({ params: { keyId: 'k1' }, body: { maxEffort: '' } }, response())
    await put({ params: { keyId: 'k1' }, body: { maxEffort: null } }, response())
    await put({ params: { keyId: 'k1' }, body: { name: 'x' } }, response())
    expect(apiKeyService.updateApiKey.mock.calls[0][1]).toEqual({ maxEffort: 'xhigh' })
    expect(apiKeyService.updateApiKey.mock.calls[1][1]).toEqual({ maxEffort: '' })
    expect(apiKeyService.updateApiKey.mock.calls[2][1]).toEqual({ maxEffort: '' })
    expect(apiKeyService.updateApiKey.mock.calls[3][1]).not.toHaveProperty('maxEffort')
  })
})
