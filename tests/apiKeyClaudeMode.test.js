// Admin API key routes (create / update): claudeMode field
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

const INVALID = { error: 'Claude mode must be direct or sdk', code: 'CLAUDE_MODE_INVALID' }

const handler = (method, path) => mockRouter[method].mock.calls.find((c) => c[0] === path).at(-1)

const response = () => {
  const res = { statusCode: 200, body: null }
  res.status = jest.fn((code) => ((res.statusCode = code), res))
  res.json = jest.fn((body) => ((res.body = body), res))
  return res
}

describe('claudeMode in the admin API key routes', () => {
  beforeEach(() => {
    apiKeyService.updateApiKey.mockReset().mockResolvedValue()
    apiKeyService.generateApiKey.mockReset().mockResolvedValue({ id: 'k1' })
  })

  it.each([
    ['post', '/api-keys', {}],
    ['put', '/api-keys/:keyId', { keyId: 'k1' }]
  ])('%s %s: 400 for another value', async (method, path, params) => {
    const res = response()
    await handler(method, path)({ params, body: { name: 'k', claudeMode: 'other' } }, res)
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual(INVALID)
    expect(apiKeyService.generateApiKey).not.toHaveBeenCalled()
    expect(apiKeyService.updateApiKey).not.toHaveBeenCalled()
  })

  it('create: passes the mode on', async () => {
    const res = response()
    await handler('post', '/api-keys')({ body: { name: 'k', claudeMode: 'sdk' } }, res)
    expect(apiKeyService.generateApiKey.mock.calls[0][0].claudeMode).toBe('sdk')
  })

  it('update: writes the mode only when it is sent', async () => {
    const put = handler('put', '/api-keys/:keyId')
    await put({ params: { keyId: 'k1' }, body: { claudeMode: 'sdk' } }, response())
    await put({ params: { keyId: 'k1' }, body: { name: 'x' } }, response())
    expect(apiKeyService.updateApiKey.mock.calls[0][1]).toEqual({ claudeMode: 'sdk' })
    expect(apiKeyService.updateApiKey.mock.calls[1][1]).not.toHaveProperty('claudeMode')
  })
})
