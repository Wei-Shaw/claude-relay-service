import { describe, expect, it } from 'vitest'
import { detectLocale } from '../locales.js'

describe('detectLocale', () => {
  it.each([
    [null, ['fr-FR', 'en'], 'fr'],
    [null, ['zh-HK'], 'zh-TW'],
    [null, ['zh-Hant-TW'], 'zh-TW'],
    [null, ['zh'], 'zh-CN'],
    [null, ['es-ES', 'de-AT'], 'de'],
    [null, ['es-ES'], 'en'],
    ['ja', ['fr-FR'], 'ja'],
    ['xx', ['it-IT'], 'it'],
    [null, [], 'en']
  ])('detectLocale(%j, %j) -> %s', (saved, languages, expected) => {
    expect(detectLocale(saved, languages)).toBe(expected)
  })
})
