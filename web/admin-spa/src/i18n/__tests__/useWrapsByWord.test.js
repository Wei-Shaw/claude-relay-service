import { describe, expect, it } from 'vitest'
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import { useWrapsByWord } from '../useWrapsByWord.js'

// Runs the composable inside a component setup with the given starting language
function mount(locale) {
  const i18n = createI18n({ legacy: false, locale, messages: {} })
  let wraps
  const app = createApp({
    setup() {
      wraps = useWrapsByWord()
      return () => null
    }
  })
  app.use(i18n).mount(document.createElement('div'))
  return { wraps, i18n }
}

describe('useWrapsByWord', () => {
  it.each([
    ['zh-CN', false],
    ['zh-TW', false],
    ['fr', true],
    ['en', true],
    ['ja', true],
    ['de', true],
    ['it', true]
  ])('%s -> %s', (locale, expected) => {
    expect(mount(locale).wraps.value).toBe(expected)
  })

  it('follows a language change', () => {
    const { wraps, i18n } = mount('zh-CN')
    i18n.global.locale.value = 'de'
    expect(wraps.value).toBe(true)
  })
})
