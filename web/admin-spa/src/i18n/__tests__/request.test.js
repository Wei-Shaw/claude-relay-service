import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { i18n, setLocale } from '../index.js'
import request, { errorMessage } from '@/utils/request.js'

beforeAll(async () => {
  await setLocale('en', { persist: false })
  // Test-only code: backend codes are added by the zones that use them
  i18n.global.mergeLocaleMessage('en', {
    errors: { TEST_NOT_FOUND: 'Account {id} not found' }
  })
})

describe('errorMessage', () => {
  it('translates a known error code with its params', () => {
    expect(errorMessage({ code: 'TEST_NOT_FOUND', params: { id: 'a1' } }, 404, '')).toBe(
      'Account a1 not found'
    )
  })

  it('finds a code in its group file (errors.<group>.json)', () => {
    expect(errorMessage({ code: 'VALIDATION_FAILED', message: 'x' }, 400, '')).toBe(
      'Invalid parameters'
    )
  })

  it('uses the server message when there is no known code', () => {
    expect(errorMessage({ message: 'x' }, 400, '')).toBe('x')
    expect(errorMessage({ code: 'NOPE', message: 'y' }, 400, '')).toBe('y')
    expect(errorMessage({ error: 'z' }, 400, '')).toBe('z')
  })

  it('falls back to the HTTP status text, then to the fallback', () => {
    expect(errorMessage(undefined, 403, '')).toBe(i18n.global.t('errors.http.403'))
    expect(errorMessage(undefined, 403, '')).not.toBe('errors.http.403')
    expect(errorMessage(undefined, 418, 'fallback')).toBe('fallback')
    expect(errorMessage(undefined, undefined, 'fallback')).toBe('fallback')
  })
})

describe('request', () => {
  // Answers every call with this status and body, without network
  const reply = (status, data) => ({
    adapter: async (config) => ({ data, status, statusText: '', headers: {}, config })
  })
  const failed = { success: false, code: 'ACCOUNT_NOT_FOUND', message: '账户不存在', extra: 1 }

  beforeAll(async () => {
    await setLocale('de', { persist: false })
  })
  afterAll(async () => {
    await setLocale('en', { persist: false })
  })

  it('translates the message of a success: false body with a known code', async () => {
    const expected = { ...failed, message: 'Konto nicht gefunden' }
    expect(await request(reply(404, failed))).toEqual(expected)
    expect(await request(reply(200, failed))).toEqual(expected)
  })

  it('leaves a body without known code, or a success: true body, intact', async () => {
    const plain = { success: false, message: '账户不存在' }
    expect(await request(reply(404, plain))).toEqual(plain)
    const unknown = { success: false, code: 'NOPE', error: 'x' }
    expect(await request(reply(404, unknown))).toEqual(unknown)
    const ok = { success: true, code: 'ACCOUNT_NOT_FOUND', message: 'ok' }
    expect(await request(reply(200, ok))).toEqual(ok)
  })
})
