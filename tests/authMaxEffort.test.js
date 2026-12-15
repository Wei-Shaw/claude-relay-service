// 认证中间件：按 Key 的 maxEffort 压低请求体，未设置时请求体原样转发
jest.mock('../src/utils/logger', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
  api: jest.fn(),
  security: jest.fn(),
  success: jest.fn()
}))
jest.mock('../src/models/redis', () => ({}))
jest.mock('../config/config', () => ({ security: {}, userManagement: {}, ldap: {} }))
jest.mock('../src/services/userService', () => ({}))
jest.mock('../src/services/apiKeyService', () => ({ validateApiKey: jest.fn() }))
jest.mock('../src/services/claudeRelayConfigService', () => ({
  isClaudeCodeOnlyEnabled: jest.fn().mockResolvedValue(false)
}))
jest.mock('../src/validators/clientValidator', () => ({}))
jest.mock('../src/validators/clients/claudeCodeValidator', () => ({}))

const apiKeyService = require('../src/services/apiKeyService')
const { authenticateApiKey } = require('../src/middleware/auth')

const request = () => ({
  headers: { 'x-api-key': 'cr_test_key_0000' },
  query: {},
  originalUrl: '/api/v1/messages',
  body: {
    max_tokens: 64000,
    output_config: { effort: 'max' },
    thinking: { type: 'enabled', budget_tokens: 60000 }
  }
})

const authenticate = async (keyData) => {
  apiKeyService.validateApiKey.mockResolvedValue({ valid: true, keyData: { id: 'k1', ...keyData } })
  const req = request()
  const next = jest.fn()
  await authenticateApiKey(req, {}, next)
  expect(next).toHaveBeenCalled()
  return req
}

describe('authenticateApiKey: max effort of the key', () => {
  it('lowers the effort and the thinking budget before the relay', async () => {
    const req = await authenticate({ maxEffort: 'medium' })
    expect(req.apiKey.maxEffort).toBe('medium')
    expect(req.body.output_config.effort).toBe('medium')
    expect(req.body.thinking.budget_tokens).toBe(8192)
  })

  it.each([[{}], [{ maxEffort: '' }]])(
    'key without max effort (%j): body forwarded unchanged',
    async (keyData) => {
      const req = await authenticate(keyData)
      expect(req.body).toEqual(request().body)
    }
  )
})
