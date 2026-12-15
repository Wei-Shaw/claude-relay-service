// Supported UI languages, each label written in its own language (shown as-is in the switcher)
export const LOCALES = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'zh-CN', label: '简体中文' },
  { code: 'zh-TW', label: '繁體中文' },
  { code: 'ja', label: '日本語' },
  { code: 'de', label: 'Deutsch' },
  { code: 'it', label: 'Italiano' }
]

export const DEFAULT_LOCALE = 'en'

const CODES = LOCALES.map((l) => l.code)

// Map a BCP 47 tag (navigator.languages entry) to a served code, or null
function matchLanguage(tag) {
  const lower = String(tag).toLowerCase()
  const primary = lower.split('-')[0]
  if (primary === 'zh') {
    // Traditional script, or a region that uses it (zh-Hans-* stays Simplified)
    return /^zh-(hant|tw|hk|mo)\b/.test(lower) ? 'zh-TW' : 'zh-CN'
  }
  return CODES.includes(primary) ? primary : null
}

// Saved choice (localStorage) -> first browser language we serve -> DEFAULT_LOCALE
export function detectLocale(saved, languages) {
  if (CODES.includes(saved)) return saved
  for (const tag of languages || []) {
    const code = matchLanguage(tag)
    if (code) return code
  }
  return DEFAULT_LOCALE
}
