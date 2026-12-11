jest.mock('../src/utils/logger', () => ({}))

const { createOpenAITestPayload } = require('../src/utils/testPayloadHelper')

describe('createOpenAITestPayload', () => {
  test('uses a structured input_text block for a streaming connectivity test', () => {
    expect(createOpenAITestPayload('gpt-5.5', { prompt: 'Reply with OK', maxTokens: 500 })).toEqual(
      {
        model: 'gpt-5.5',
        input: [{ role: 'user', content: [{ type: 'input_text', text: 'Reply with OK' }] }],
        max_output_tokens: 500,
        stream: true
      }
    )
  })

  test('uses the same input format for a non-streaming account test', () => {
    expect(createOpenAITestPayload('gpt-4o-mini', { stream: false })).toEqual({
      model: 'gpt-4o-mini',
      input: [{ role: 'user', content: [{ type: 'input_text', text: 'hi' }] }],
      max_output_tokens: 100,
      stream: false
    })
  })
})
