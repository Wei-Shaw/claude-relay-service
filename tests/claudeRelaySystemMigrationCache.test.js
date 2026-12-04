jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn(),
  api: jest.fn()
}))
jest.mock('../config/config', () => ({ claude: {} }), { virtual: true })
jest.mock('../src/models/redis', () => ({}))
jest.mock('../src/services/account/claudeAccountService', () => ({}))
jest.mock('../src/services/scheduler/unifiedClaudeScheduler', () => ({}))
jest.mock('../src/services/userMessageQueueService', () => ({}))

const claudeRelayService = require('../src/services/relay/claudeRelayService')

const buildBody = (system) => ({
  model: 'claude-sonnet-4-5',
  max_tokens: 100,
  system,
  messages: [{ role: 'user', content: 'hello' }]
})

describe('claudeRelayService._processRequestBody system migration', () => {
  it('keeps the client cache_control breakpoint when system is moved into messages', () => {
    const body = buildBody([
      { type: 'text', text: 'Rules part 1' },
      { type: 'text', text: 'Rules part 2', cache_control: { type: 'ephemeral' } }
    ])

    const processed = claudeRelayService._processRequestBody(body, null, false)

    const instruction = processed.messages[0]
    expect(instruction.role).toBe('user')
    expect(instruction.content[0].text).toContain('Rules part 1')
    expect(instruction.content[0].text).toContain('Rules part 2')
    expect(instruction.content[0].cache_control).toEqual({ type: 'ephemeral' })
  })

  it('does not add cache_control when the client did not set one', () => {
    const body = buildBody([{ type: 'text', text: 'Rules without caching' }])

    const processed = claudeRelayService._processRequestBody(body, null, false)

    expect(processed.messages[0].content[0].cache_control).toBeUndefined()
  })

  it('does not mutate the original request body', () => {
    const system = [{ type: 'text', text: 'Rules', cache_control: { type: 'ephemeral' } }]
    const body = buildBody(system)

    claudeRelayService._processRequestBody(body, null, false)

    expect(body.system).toBe(system)
    expect(body.messages).toHaveLength(1)
  })
})
