import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { i18n, setLocale } from '../index.js'
import request from '@/utils/request.js'
import { useTestState } from '@/utils/useTestState.js'

beforeAll(async () => {
  await setLocale('de', { persist: false })
})
afterAll(async () => {
  await setLocale('en', { persist: false })
})

// Answers the request with this status and body, without network
const reply = (status, data) => ({
  adapter: async (config) => ({ data, status, statusText: '', headers: {}, config })
})

// ApiStatsView shows `res.message || res.error || fallback` for a failed redemption
describe('stats page: card redemption error', () => {
  const shown = (res) => res.message || res.error || 'fallback'

  it('shows the translated text of a known code (in message, error stays as sent)', async () => {
    const body = { success: false, error: '卡号不存在', code: 'STATS_CARD_NOT_FOUND' }
    const res = await request(reply(400, body))
    expect(res.error).toBe('卡号不存在')
    expect(shown(res)).toBe('Kartennummer nicht gefunden')
  })

  it('keeps the server text without code, then the fallback', async () => {
    expect(shown(await request(reply(400, { success: false, error: 'boom' })))).toBe('boom')
    expect(shown({ success: false })).toBe('fallback')
  })
})

describe('useTestState: error body of a test route', () => {
  let state
  const app = createApp({
    setup() {
      state = useTestState()
      return () => null
    }
  })
  app.use(i18n).mount(document.createElement('div'))

  const fail = (status, body) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }))
  afterEach(() => vi.restoreAllMocks())

  it('translates a known code with its params', async () => {
    fail(403, {
      error: 'Permission denied',
      message: 'This API key does not have Gemini permission',
      code: 'STATS_PERMISSION_DENIED',
      params: { platform: 'Gemini' }
    })
    await state.sendTestRequest('/apiStats/api-key/test-gemini', {})
    expect(state.errorMessage.value).toBe('Dieser API-Schlüssel hat keine Gemini-Berechtigung')
  })

  it('keeps the server text, or HTTP <status>, without code', async () => {
    fail(500, { error: 'Test failed', message: 'upstream down' })
    await state.sendTestRequest('/apiStats/api-key/test', {})
    expect(state.errorMessage.value).toBe('upstream down')
    fail(502, {})
    await state.sendTestRequest('/apiStats/api-key/test', {})
    expect(state.errorMessage.value).toBe('HTTP 502')
  })
})

describe('stats store: local validation message', () => {
  it('shows the translated text of a malformed key', async () => {
    const { createPinia, setActivePinia } = await import('pinia')
    const { useApiStatsStore } = await import('@/stores/apistats.js')
    setActivePinia(createPinia())
    const store = useApiStatsStore()
    store.apiKey = 'short'
    await store.queryStats()
    expect(store.error).toBe(i18n.global.t('apistats.errors.invalidFormat'))
    expect(store.error).not.toContain('apistats.')
  })
})
