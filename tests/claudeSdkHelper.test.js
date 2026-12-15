const {
  parseClaudeMode,
  isValidClaudeMode,
  sdkUnsupportedReason,
  runWithClaudeMode,
  getClaudeModeContext,
  isAccountTypeAllowed
} = require('../src/utils/claudeSdkHelper')

const user = { role: 'user', content: 'Hello' }

describe('parseClaudeMode / isValidClaudeMode', () => {
  it('treats a missing or unknown mode as direct (keys created before this feature)', () => {
    expect(parseClaudeMode(undefined)).toBe('direct')
    expect(parseClaudeMode('')).toBe('direct')
    expect(parseClaudeMode('other')).toBe('direct')
    expect(parseClaudeMode('direct')).toBe('direct')
    expect(parseClaudeMode('sdk')).toBe('sdk')
  })

  it('accepts direct, sdk or no value', () => {
    expect(isValidClaudeMode(undefined)).toBe(true)
    expect(isValidClaudeMode('direct')).toBe(true)
    expect(isValidClaudeMode('sdk')).toBe(true)
    expect(isValidClaudeMode('other')).toBe(false)
    expect(isValidClaudeMode(null)).toBe(false)
  })
})

describe('sdkUnsupportedReason', () => {
  it('returns null for a plain or missing body', () => {
    expect(sdkUnsupportedReason({ messages: [user] })).toBeNull()
    expect(sdkUnsupportedReason(null)).toBeNull()
  })

  it('rejects prefill (last message from the assistant)', () => {
    const body = { messages: [user, { role: 'assistant', content: 'Here' }] }
    expect(sdkUnsupportedReason(body)).toBe('prefill')
  })

  it.each([{ type: 'tool', name: 'x' }, { type: 'any' }])('rejects tool_choice %p', (choice) => {
    expect(sdkUnsupportedReason({ messages: [user], tool_choice: choice })).toBe(
      'forced_tool_choice'
    )
  })

  it('accepts tool_choice auto', () => {
    expect(sdkUnsupportedReason({ messages: [user], tool_choice: { type: 'auto' } })).toBeNull()
  })

  it('rejects strict tools, remote images and a context above 200K tokens', () => {
    expect(sdkUnsupportedReason({ messages: [user], tools: [{ name: 'x', strict: true }] })).toBe(
      'strict_tools'
    )
    const image = { type: 'image', source: { type: 'url', url: 'https://example.com/a.png' } }
    expect(sdkUnsupportedReason({ messages: [{ role: 'user', content: [image] }] })).toBe(
      'remote_image'
    )
    const big = { messages: [{ role: 'user', content: 'a'.repeat(900000) }] }
    expect(sdkUnsupportedReason(big)).toBe('context_too_large')
    // base64 images do not count as text in the estimate
    const inline = { type: 'image', source: { type: 'base64', data: 'a'.repeat(900000) } }
    expect(sdkUnsupportedReason({ messages: [{ role: 'user', content: [inline] }] })).toBeNull()
  })
})

describe('runWithClaudeMode / getClaudeModeContext', () => {
  it('is null outside a request', () => {
    expect(getClaudeModeContext()).toBeNull()
  })

  it('a key without claudeMode (direct) gets no context at all', () => {
    let seen = 'unset'
    runWithClaudeMode(
      { apiKey: {}, body: { messages: [] }, originalUrl: '/api/v1/messages' },
      () => {
        seen = getClaudeModeContext()
      }
    )
    expect(seen).toBeNull()
  })

  it('keeps the context of an sdk key across awaits', async () => {
    const req = {
      apiKey: { claudeMode: 'sdk' },
      body: { messages: [user, { role: 'assistant', content: 'Here' }] },
      originalUrl: '/api/v1/messages'
    }
    const seen = []
    await runWithClaudeMode(req, async () => {
      seen.push(getClaudeModeContext())
      await new Promise((resolve) => setImmediate(resolve))
      seen.push(getClaudeModeContext())
    })
    const expected = { claudeMode: 'sdk', sdkUnsupported: 'prefill' }
    expect(seen).toEqual([expected, expected])
    expect(getClaudeModeContext()).toBeNull()
  })

  it('outside the Messages routes (OpenAI format), the SDK does not serve the request', () => {
    const seen = {}
    for (const url of [
      '/openai/claude/v1/chat/completions',
      '/api/v1/chat/completions',
      '/api/v1/messages',
      '/claude/v1/messages?beta=true',
      '/api/v1/messages/count_tokens'
    ]) {
      const req = { apiKey: { claudeMode: 'sdk' }, body: { messages: [] }, originalUrl: url }
      runWithClaudeMode(req, () => {
        seen[url] = getClaudeModeContext().sdkUnsupported
      })
    }
    expect(seen).toEqual({
      '/openai/claude/v1/chat/completions': 'non_messages_route',
      '/api/v1/chat/completions': 'non_messages_route',
      '/api/v1/messages': null,
      '/claude/v1/messages?beta=true': null,
      '/api/v1/messages/count_tokens': null
    })
  })
})

describe('isAccountTypeAllowed', () => {
  const SDK = { claudeMode: 'sdk', sdkUnsupported: null }
  const SDK_PREFILL = { claudeMode: 'sdk', sdkUnsupported: 'prefill' }

  it('without context (direct key): current behaviour, claude-sdk never used', () => {
    expect(isAccountTypeAllowed('claude-official', null)).toBe(true)
    expect(isAccountTypeAllowed('claude-console', null)).toBe(true)
    expect(isAccountTypeAllowed('claude-sdk', null)).toBe(false)
  })

  it('sdk key: claude-sdk when servable and Console only', () => {
    expect(isAccountTypeAllowed('claude-sdk', SDK)).toBe(true)
    expect(isAccountTypeAllowed('claude-sdk', SDK_PREFILL)).toBe(false)
    expect(isAccountTypeAllowed('claude-official', SDK)).toBe(false)
    expect(isAccountTypeAllowed('claude-console', SDK)).toBe(true)
    expect(isAccountTypeAllowed('bedrock', SDK)).toBe(false)
    // ccr is only scheduled through the explicit "ccr," model prefix
    expect(isAccountTypeAllowed('ccr', SDK)).toBe(true)
  })
})
