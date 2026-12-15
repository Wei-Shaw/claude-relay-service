// count_tokens on a claude-sdk account: the real route of src/routes/api.js returns 501
const express = require('express')
const request = require('supertest')

jest.mock('../src/services/relay/claudeRelayService', () => ({}))
jest.mock('../src/services/relay/claudeConsoleRelayService', () => ({}))
jest.mock('../src/services/relay/bedrockRelayService', () => ({}))
jest.mock('../src/services/relay/ccrRelayService', () => ({}))
jest.mock('../src/services/account/bedrockAccountService', () => ({}))
jest.mock('../src/services/account/claudeAccountService', () => ({}))
jest.mock('../src/services/account/claudeConsoleAccountService', () => ({}))
jest.mock('../src/services/anthropicGeminiBridgeService', () => ({}))
jest.mock('../src/services/account/claudeSdkAccountService', () => ({}))
jest.mock('../src/utils/rateLimitHelper', () => ({}))
jest.mock('../src/services/apiKeyService', () => ({ hasPermission: () => true }))
jest.mock('../src/services/claudeRelayConfigService', () => ({
  extractOriginalSessionId: () => null,
  validateNewSession: async () => ({ valid: true, isNewSession: false })
}))
jest.mock('../src/services/scheduler/unifiedClaudeScheduler', () => ({
  selectAccountForApiKey: async () => ({ accountId: 'acc-1', accountType: 'claude-sdk' })
}))
jest.mock('../src/middleware/auth', () => ({
  authenticateApiKey: (req, _res, next) => {
    req.apiKey = { id: 'key-1', name: 'key', permissions: 'all' }
    next()
  }
}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  api: jest.fn()
}))

const app = express()
app.use(express.json())
app.use('/api', require('../src/routes/api'))

test('count_tokens on a Claude SDK account: 501 not_supported', async () => {
  const res = await request(app)
    .post('/api/v1/messages/count_tokens')
    .send({ model: 'claude-test', messages: [{ role: 'user', content: 'Hello' }] })
  expect(res.status).toBe(501)
  expect(res.body).toEqual({
    error: {
      type: 'not_supported',
      message: 'Token counting is not supported for Claude SDK accounts'
    }
  })
})
