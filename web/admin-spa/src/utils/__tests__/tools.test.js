import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { i18n, setLocale } from '@/i18n'
import { copyText, formatDateTime, formatNumber, formatRelativeTime } from '@/utils/tools'

const MIN = 60000
const ago = (ms) => new Date(Date.now() - ms)
// The zh-CN output before i18n, computed the way the old code did
const LONG = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
}

beforeAll(async () => {
  for (const code of ['en', 'fr', 'de']) await setLocale(code, { persist: false })
  await setLocale('zh-CN', { persist: false })
})

afterEach(async () => {
  vi.restoreAllMocks()
  // showToast keeps its container: empty it, do not remove it
  document.getElementById('toast-container')?.replaceChildren()
  await setLocale('zh-CN', { persist: false })
})

describe('zh-CN output is unchanged', () => {
  it('formatRelativeTime', () => {
    expect(formatRelativeTime(ago(10 * 1000))).toBe('刚刚')
    expect(formatRelativeTime(ago(5 * MIN))).toBe('5分钟前')
    expect(formatRelativeTime(ago(3 * 60 * MIN))).toBe('3小时前')
    expect(formatRelativeTime(ago(2 * 24 * 60 * MIN))).toBe('2天前')
    const old = ago(30 * 24 * 60 * MIN)
    expect(formatRelativeTime(old)).toBe(old.toLocaleDateString('zh-CN'))
    expect(formatRelativeTime(null)).toBe('')
  })

  it('formatDateTime', () => {
    const date = '2026-01-05T06:05:09'
    expect(formatDateTime(date)).toBe(new Date(date).toLocaleString('zh-CN', LONG))
    expect(formatDateTime('not a date')).toBe(new Date('x').toLocaleString('zh-CN', LONG))
    expect(formatDateTime('')).toBe('')
  })

  it('formatNumber', () => {
    for (const num of [0, 7, 999, 1234.5678, -42.25, 1500, 2.5e6, 3e9, NaN, Infinity]) {
      const abs = Math.abs(num)
      const before =
        abs >= 1e9
          ? (num / 1e9).toFixed(2) + 'B'
          : abs >= 1e6
            ? (num / 1e6).toFixed(2) + 'M'
            : abs >= 1e3
              ? (num / 1e3).toFixed(1) + 'K'
              : num.toLocaleString('zh-CN')
      expect(formatNumber(num)).toBe(before)
    }
    expect(formatNumber(null)).toBe('0')
    expect(formatNumber('12')).toBe('12')
  })

  it('copyText messages', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue() } })
    await copyText('x')
    expect(document.body.textContent).toContain('已复制')
    navigator.clipboard.writeText.mockRejectedValue(new Error('denied'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await copyText('x')).toBe(false)
    expect(document.body.textContent).toContain('复制失败')
  })
})

describe('other languages', () => {
  it('formatRelativeTime follows the language, with plurals', async () => {
    await setLocale('fr', { persist: false })
    expect(formatRelativeTime(ago(1 * MIN))).toBe('il y a 1 minute')
    expect(formatRelativeTime(ago(2 * 24 * 60 * MIN))).toBe('il y a 2 jours')
    await setLocale('en', { persist: false })
    expect(formatRelativeTime(ago(1 * 60 * MIN))).toBe('1 hour ago')
    expect(formatRelativeTime(ago(10 * 1000))).toBe('Just now')
    const old = ago(30 * 24 * 60 * MIN)
    expect(formatRelativeTime(old)).toBe(old.toLocaleDateString('en'))
  })

  it('formatNumber and copyText follow the language', async () => {
    await setLocale('de', { persist: false })
    expect(formatNumber(999.5)).toBe('999,5')
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue() } })
    await copyText('x')
    expect(document.body.textContent).toContain(i18n.global.t('common.utils.copied'))
    expect(document.body.textContent).toContain('Kopiert')
  })
})
