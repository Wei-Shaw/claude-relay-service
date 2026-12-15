import { beforeAll, describe, expect, it } from 'vitest'
import { i18n, setLocale } from '../index.js'
import { errorMessage } from '@/utils/request.js'

beforeAll(async () => {
  await setLocale('en', { persist: false })
  // Test-only code: backend codes are added by the zones that use them
  i18n.global.mergeLocaleMessage('en', {
    errors: { ACCOUNT_NOT_FOUND: 'Account {id} not found' }
  })
})

describe('errorMessage', () => {
  it('translates a known error code with its params', () => {
    expect(errorMessage({ code: 'ACCOUNT_NOT_FOUND', params: { id: 'a1' } }, 404, '')).toBe(
      'Account a1 not found'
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
