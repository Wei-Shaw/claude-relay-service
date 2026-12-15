import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// Languages written without spaces between words: their layout stays as before i18n
const NO_WORD_SPACES = ['zh-CN', 'zh-TW']

// True when the current language breaks lines between words, so a row of controls may wrap
// (flex-wrap) instead of overflowing or breaking labels one character per line
export function useWrapsByWord() {
  const { locale } = useI18n()
  return computed(() => !NO_WORD_SPACES.includes(locale.value))
}
