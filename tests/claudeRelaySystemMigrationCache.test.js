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

const HEADER = '[System Instructions - follow these strictly]\n'

const buildBody = (system, messages = [{ role: 'user', content: 'hello' }]) => ({
  model: 'claude-sonnet-4-5',
  max_tokens: 100,
  system,
  messages
})

const migrate = (body) => claudeRelayService._processRequestBody(body, null, false)

const countCacheControl = (body) => {
  let total = 0
  for (const message of body.messages || []) {
    if (Array.isArray(message.content)) {
      total += message.content.filter((item) => item && item.cache_control).length
    }
  }
  if (Array.isArray(body.system)) {
    total += body.system.filter((item) => item && item.cache_control).length
  }
  return total
}

describe('claudeRelayService._processRequestBody system migration', () => {
  it('keeps each system block and its cache_control at the original position', () => {
    const processed = migrate(
      buildBody([
        { type: 'text', text: 'Stable rules', cache_control: { type: 'ephemeral' } },
        { type: 'text', text: 'Changing date' }
      ])
    )

    const blocks = processed.messages[0].content
    expect(processed.messages[0].role).toBe('user')
    expect(blocks).toEqual([
      { type: 'text', text: `${HEADER}Stable rules`, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Changing date' }
    ])
    expect(processed.messages[1].role).toBe('assistant')
  })

  it('keeps multiple breakpoints on their own blocks', () => {
    const processed = migrate(
      buildBody([
        { type: 'text', text: 'A', cache_control: { type: 'ephemeral' } },
        { type: 'text', text: 'B', cache_control: { type: 'ephemeral' } }
      ])
    )

    const blocks = processed.messages[0].content
    expect(blocks[0].cache_control).toEqual({ type: 'ephemeral' })
    expect(blocks[1]).toEqual({ type: 'text', text: 'B', cache_control: { type: 'ephemeral' } })
  })

  it('does not add cache_control when the client did not set one', () => {
    const processed = migrate(buildBody([{ type: 'text', text: 'Rules without caching' }]))

    expect(processed.messages[0].content).toEqual([
      { type: 'text', text: `${HEADER}Rules without caching` }
    ])
  })

  it('ignores breakpoints on non-text blocks and moves breakpoints of blank text blocks back', () => {
    const processed = migrate(
      buildBody([
        { type: 'text', text: 'Rules' },
        { type: 'text', text: '   ', cache_control: { type: 'ephemeral' } },
        { type: 'image', cache_control: { type: 'ephemeral' } },
        { type: 'text', text: 'Tail' }
      ])
    )

    expect(processed.messages[0].content).toEqual([
      { type: 'text', text: `${HEADER}Rules`, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Tail' }
    ])
  })

  it('migrates a string system without adding cache_control', () => {
    const processed = migrate(buildBody('  String rules  '))

    expect(processed.messages[0].content).toEqual([{ type: 'text', text: `${HEADER}String rules` }])
  })

  it('does not inject an instruction message for blank system', () => {
    const processed = migrate(buildBody([{ type: 'text', text: '  ' }]))

    expect(processed.messages).toEqual([{ role: 'user', content: 'hello' }])
  })

  it('strips ttl from the migrated breakpoint without mutating the original request', () => {
    const system = [
      { type: 'text', text: 'Rules', cache_control: { type: 'ephemeral', ttl: '1h' } }
    ]
    const body = buildBody(system)

    const processed = migrate(body)

    expect(processed.messages[0].content[0].cache_control).toEqual({ type: 'ephemeral' })
    expect(body.system).toBe(system)
    expect(system[0].cache_control).toEqual({ type: 'ephemeral', ttl: '1h' })
    expect(body.messages).toEqual([{ role: 'user', content: 'hello' }])
  })

  it('still respects the 4 cache_control limit after migration', () => {
    const processed = migrate(
      buildBody(
        [
          { type: 'text', text: 'S1', cache_control: { type: 'ephemeral' } },
          { type: 'text', text: 'S2', cache_control: { type: 'ephemeral' } }
        ],
        [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'M1', cache_control: { type: 'ephemeral' } },
              { type: 'text', text: 'M2', cache_control: { type: 'ephemeral' } },
              { type: 'text', text: 'M3', cache_control: { type: 'ephemeral' } }
            ]
          }
        ]
      )
    )

    expect(countCacheControl(processed)).toBe(4)
    // 迁移后的 system 断点排在 messages 最前，按现有裁剪规则从 messages 开头开始移除
    expect(processed.messages[0].content[0].cache_control).toBeUndefined()
    expect(processed.messages[0].content[1].cache_control).toEqual({ type: 'ephemeral' })
    expect(processed.messages[2].content.map((item) => Boolean(item.cache_control))).toEqual([
      true,
      true,
      true
    ])
  })
})
