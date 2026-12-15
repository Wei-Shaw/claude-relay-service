// 非 Claude Code 客户端的 system 迁移到 messages 后，其提示词缓存断点（含 ttl）应被保留
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn(),
  api: jest.fn()
}))

jest.mock('../config/config', () => require('../config/config.example'), {
  virtual: true
})

jest.mock('../src/models/redis', () => ({}))
jest.mock('../src/services/account/claudeAccountService', () => ({}))
jest.mock('../src/services/scheduler/unifiedClaudeScheduler', () => ({}))
jest.mock('../src/services/claudeCodeHeadersService', () => ({}))
jest.mock('../src/services/requestIdentityService', () => ({}))
jest.mock('../src/services/userMessageQueueService', () => ({}))
jest.mock('../src/utils/upstreamErrorHelper', () => ({}))

const relay = require('../src/services/relay/claudeRelayService')

const body = (systemCc, messageCc) => ({
  model: 'claude-haiku-5-5',
  max_tokens: 16,
  system: [{ type: 'text', text: 'You are a helpful agent.', cache_control: systemCc }],
  messages: [
    { role: 'user', content: [{ type: 'text', text: 'Say ok.', cache_control: messageCc }] }
  ]
})

describe('prompt caching for non-Claude-Code clients', () => {
  it('keeps the system cache breakpoint when system moves into messages', () => {
    const out = relay._processRequestBody(body({ type: 'ephemeral' }), null, false)
    const instructions = out.messages[0].content[0]
    expect(instructions.text).toContain('You are a helpful agent.')
    expect(instructions.cache_control).toEqual({ type: 'ephemeral' })
  })

  it('keeps the cache_control ttl sent by the client', () => {
    const ttl = { type: 'ephemeral', ttl: '1h' }
    const out = relay._processRequestBody(body(ttl, ttl), null, false)
    expect(out.messages[0].content[0].cache_control).toEqual(ttl)
    expect(out.messages[2].content[0].cache_control).toEqual(ttl)
  })

  it('adds no breakpoint when system had none', () => {
    const out = relay._processRequestBody(body(undefined), null, false)
    expect(out.messages[0].content[0].cache_control).toBeUndefined()
  })
})
