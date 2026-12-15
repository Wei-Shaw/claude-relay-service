import { describe, expect, it } from 'vitest'
import { i18n, setLocale } from '../index.js'

// Real locale files: counts passed as the plural choice, as the components do
const t = (locale, key, named, n) => i18n.global.t(key, named, n, { locale })

describe('plural counts in the locale files', () => {
  const cases = {
    en: ['1 key', '2 keys', 'Requests: 1 request', 'Requests: 2 requests'],
    fr: ['1 clé', '2 clés', 'Requêtes : 1 requête', 'Requêtes : 2 requêtes'],
    de: ['1 Schlüssel', '2 Schlüssel', 'Anfragen: 1 Anfrage', 'Anfragen: 2 Anfragen'],
    it: ['1 chiave', '2 chiavi', 'Richieste: 1 richiesta', 'Richieste: 2 richieste'],
    ja: ['1 件', '2 件', 'リクエスト数: 1 回', 'リクエスト数: 2 回'],
    'zh-CN': ['1 个', '2 个', '请求次数: 1 次', '请求次数: 2 次'],
    'zh-TW': ['1 個', '2 個', '請求次數: 1 次', '請求次數: 2 次']
  }

  for (const [locale, [key1, key2, req1, req2]] of Object.entries(cases)) {
    it(`${locale}: sessionKey badge and request tooltip`, async () => {
      await setLocale(locale, { persist: false })
      const keyCount = 'accounts.components.oauth.keyCount'
      expect(t(locale, keyCount, { count: 1 }, 1)).toBe(key1)
      expect(t(locale, keyCount, { count: 2 }, 2)).toBe(key2)
      const label = t(locale, 'accounts.components.usage.chartRequests')
      const value = 'accounts.components.usage.chartRequestsValue'
      expect(t(locale, value, { label, value: '1' }, 1)).toBe(req1)
      expect(t(locale, value, { label, value: '2' }, 2)).toBe(req2)
    })
  }
})

describe('API key status column of the user usage stats', () => {
  const cases = {
    fr: ['Activée', 'Désactivée', 'Supprimée'],
    en: ['Enabled', 'Disabled', 'Deleted'],
    'zh-CN': ['启用', '禁用', '已删除'],
    'zh-TW': ['啟用', '停用', '已刪除'],
    ja: ['有効', '無効', '削除済み'],
    de: ['Aktiviert', 'Deaktiviert', 'Gelöscht'],
    it: ['Abilitata', 'Disabilitata', 'Eliminata']
  }

  for (const [locale, expected] of Object.entries(cases)) {
    it(locale, async () => {
      await setLocale(locale, { persist: false })
      const status = ['enabled', 'disabled', 'deleted'].map((s) =>
        i18n.global.t(`user.usage.status.${s}`, {}, { locale })
      )
      expect(status).toEqual(expected)
    })
  }
})
