import { afterEach, describe, expect, it, vi } from 'vitest'
import dayjs from 'dayjs'
import { buildMessages, currentLocale, elementLocale, i18n, setLocale } from '../index.js'

// ja loads slowly, so a later request can overtake it
vi.mock('dayjs/locale/ja', async () => {
  await new Promise((resolve) => setTimeout(resolve, 50))
  return {}
})
vi.mock('dayjs/locale/it', () => {
  throw new Error('chunk failed')
})
vi.mock('element-plus/es/locale/lang/it', () => {
  throw new Error('chunk failed')
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('buildMessages', () => {
  it('places each file at the path named by its file name', () => {
    const messages = buildMessages([
      ['./locales/fr/accounts.form.json', { name: 'Nom' }],
      ['./locales/fr/common.json', { save: 'Enregistrer' }],
      ['./locales/fr/accounts.json', { title: 'Comptes', form: { proxy: 'Proxy' } }]
    ])
    expect(messages).toEqual({
      accounts: { title: 'Comptes', form: { name: 'Nom', proxy: 'Proxy' } },
      common: { save: 'Enregistrer' }
    })
  })
})

describe('setLocale', () => {
  it('activates the language everywhere, and is idempotent', async () => {
    await setLocale('de')
    await setLocale('de')
    expect(i18n.global.locale.value).toBe('de')
    expect(currentLocale.value).toBe('de')
    expect(localStorage.getItem('locale')).toBe('de')
    expect(document.documentElement.lang).toBe('de')
    expect(dayjs.locale()).toBe('de')
    expect(elementLocale.value.name).toBe('de')
  })

  it('maps zh-CN to the dayjs locale name and falls back to en for unknown codes', async () => {
    await setLocale('zh-CN')
    expect(dayjs.locale()).toBe('zh-cn')
    expect(elementLocale.value.name).toBe('zh-cn')
    await setLocale('xx')
    expect(currentLocale.value).toBe('en')
  })

  it('does not save the language when persist is false', async () => {
    await setLocale('fr', { persist: false })
    expect(currentLocale.value).toBe('fr')
    expect(localStorage.getItem('locale')).toBeNull()
  })

  it('keeps the last requested language when an earlier load finishes later', async () => {
    await Promise.all([setLocale('ja'), setLocale('fr')])
    expect(currentLocale.value).toBe('fr')
    expect(localStorage.getItem('locale')).toBe('fr')
    expect(dayjs.locale()).toBe('fr')
  })

  it('switches even when the dayjs locale fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await setLocale('it')
    expect(currentLocale.value).toBe('it')
    expect(dayjs.locale()).toBe('en')
    expect(warn).toHaveBeenCalled()
  })

  it('keeps the previous Element Plus locale when the new one fails to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await setLocale('de')
    await setLocale('it')
    expect(currentLocale.value).toBe('it')
    expect(elementLocale.value.name).toBe('de')
  })

  it('switches even when storage is refused', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    await setLocale('de')
    expect(currentLocale.value).toBe('de')
  })
})

describe('module load', () => {
  it('starts when storage is refused', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    vi.resetModules()
    const fresh = await import('../index.js')
    expect(fresh.currentLocale.value).toBeTruthy()
  })

  it('starts with the zh-CN Element Plus locale when the language one fails to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.resetModules()
    const fresh = await import('../index.js')
    await fresh.setLocale('it')
    expect(fresh.elementLocale.value.name).toBe('zh-cn')
  })
})

describe('pluralRules', () => {
  const plural = (locale, message, count) => {
    i18n.global.mergeLocaleMessage(locale, { test: { plural: message } })
    return i18n.global.t('test.plural', count, { locale })
  }

  it('follows Intl.PluralRules with two forms', () => {
    expect(plural('fr', '{count} clé | {count} clés', 0)).toBe('0 clé')
    expect(plural('fr', '{count} clé | {count} clés', 1)).toBe('1 clé')
    expect(plural('fr', '{count} clé | {count} clés', 2)).toBe('2 clés')
    expect(plural('en', '{count} key | {count} keys', 0)).toBe('0 keys')
    expect(plural('en', '{count} key | {count} keys', 1)).toBe('1 key')
    expect(plural('de', '{count} Schlüssel | {count} Schlüssel', 1)).toBe('1 Schlüssel')
    expect(plural('de', '{count} Mitglied | {count} Mitglieder', 1)).toBe('1 Mitglied')
    expect(plural('de', '{count} Mitglied | {count} Mitglieder', 3)).toBe('3 Mitglieder')
  })

  it('reads three forms as zero | one | many', () => {
    const message = 'aucune clé | {count} clé | {count} clés'
    expect(plural('fr', message, 0)).toBe('aucune clé')
    expect(plural('fr', message, 1)).toBe('1 clé')
    expect(plural('fr', message, 5)).toBe('5 clés')
    expect(plural('en', 'no keys | one key | {count} keys', 2)).toBe('2 keys')
  })

  it('uses the only form in languages without plural', () => {
    expect(plural('ja', '{count} 件', 1)).toBe('1 件')
    expect(plural('ja', '{count} 件', 0)).toBe('0 件')
    expect(plural('zh-CN', '{count} 个', 2)).toBe('2 个')
  })
})

describe('formats', () => {
  it('medium in zh-CN matches toLocaleString("zh-CN")', () => {
    const date = new Date(2026, 0, 5, 6, 5, 9)
    expect(i18n.global.d(date, 'medium', 'zh-CN')).toBe(date.toLocaleString('zh-CN'))
  })
})
