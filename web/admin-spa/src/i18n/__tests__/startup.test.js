import { describe, expect, it, vi } from 'vitest'
import { currentLocale, i18n, loadInitialLocale } from '../index.js'

vi.mock('../locales/fr/common.json', () => {
  throw new Error('chunk failed')
})

describe('loadInitialLocale', () => {
  it('falls back to English when the detected language fails to load', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    i18n.global.locale.value = 'fr'
    await loadInitialLocale()
    expect(currentLocale.value).toBe('en')
    expect(i18n.global.t('common.actions.save')).toBe('Save')
    expect(error).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('locale')).toBeNull()
  })
})
