const { EFFORTS, BUDGET_CAP, clampEffort, isValidMaxEffort } = require('../src/utils/effortLimiter')

const fullBody = () => ({
  max_tokens: 64000,
  output_config: { effort: 'max' },
  thinking: { type: 'enabled', budget_tokens: 60000 }
})

describe('effortLimiter', () => {
  it('exposes the effort levels and thinking budget caps', () => {
    expect(EFFORTS).toEqual(['low', 'medium', 'high', 'xhigh', 'max'])
    expect(BUDGET_CAP).toEqual({ low: 2048, medium: 8192, high: 16384, xhigh: 32768, max: null })
  })

  it('lowers an effort above the key maximum and keeps one below it', () => {
    expect(clampEffort({ output_config: { effort: 'max' } }, 'medium').output_config.effort).toBe(
      'medium'
    )
    expect(clampEffort({ output_config: { effort: 'low' } }, 'medium').output_config.effort).toBe(
      'low'
    )
  })

  it.each([
    ['low', 2048],
    ['medium', 8192],
    ['high', 16384],
    ['xhigh', 32768]
  ])('caps thinking.budget_tokens for %s at %i', (maxEffort, cap) => {
    expect(clampEffort(fullBody(), maxEffort).thinking.budget_tokens).toBe(cap)
  })

  it('caps the budget without max_tokens (count_tokens) to a finite number', () => {
    const body = { thinking: { type: 'enabled', budget_tokens: 40000 } }
    expect(clampEffort(body, 'high').thinking.budget_tokens).toBe(16384)
  })

  it.each([
    ['claude-sonnet-4-6', 'high'],
    ['claude-opus-4-5-20251101', 'high'],
    ['claude-opus-4-20250514', 'high'],
    ['some-unknown-model', 'high'],
    [undefined, 'high'],
    ['claude-opus-4-7', 'xhigh'],
    ['claude-opus-5-5', 'xhigh'],
    ['claude-sonnet-5-0', 'xhigh'],
    ['claude-fable-1', 'xhigh']
  ])('xhigh limit, %s asking for max: sends %s', (model, expected) => {
    const body = { model, output_config: { effort: 'max' } }
    expect(clampEffort(body, 'xhigh').output_config.effort).toBe(expected)
  })

  it('keeps a budget already under the cap', () => {
    const body = { max_tokens: 8000, thinking: { type: 'enabled', budget_tokens: 1000 } }
    expect(clampEffort(body, 'low').thinking.budget_tokens).toBe(1000)
  })

  it.each([[undefined], [''], [null], ['max'], ['turbo']])(
    'leaves the body untouched for max effort %j',
    (maxEffort) => {
      const body = fullBody()
      const copy = structuredClone(body)
      expect(clampEffort(body, maxEffort)).toBe(body)
      expect(body).toEqual(copy)
    }
  )

  it.each([
    [{ thinking: { type: 'disabled' } }],
    [{ max_tokens: 100 }],
    [{ output_config: {} }],
    [{ output_config: { effort: 'turbo' } }]
  ])('adds nothing when the field is absent, disabled or unknown (%j)', (body) => {
    const copy = structuredClone(body)
    expect(clampEffort(body, 'low')).toEqual(copy)
  })

  it.each([[undefined], [null], ['text'], [[{ output_config: { effort: 'max' } }]]])(
    'ignores a body that is not an object (%j)',
    (body) => {
      const copy = structuredClone(body)
      expect(clampEffort(body, 'low')).toEqual(copy)
    }
  )

  it('isValidMaxEffort accepts empty values and known levels only', () => {
    expect(isValidMaxEffort(undefined)).toBe(true)
    expect(isValidMaxEffort(null)).toBe(true)
    expect(isValidMaxEffort('')).toBe(true)
    expect(isValidMaxEffort('xhigh')).toBe(true)
    expect(isValidMaxEffort('turbo')).toBe(false)
    expect(isValidMaxEffort(3)).toBe(false)
    expect(isValidMaxEffort(true)).toBe(false)
  })
})
