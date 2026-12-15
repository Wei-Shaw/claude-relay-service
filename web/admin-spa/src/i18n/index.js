import { computed, shallowRef } from 'vue'
import { createI18n } from 'vue-i18n'
import dayjs from 'dayjs'
import { DEFAULT_LOCALE, LOCALES, detectLocale } from './locales.js'
import { datetimeFormats, numberFormats } from './formats.js'

const CODES = LOCALES.map((l) => l.code)

// Every locales/<code>/<name>.json, loaded on demand (one chunk per file)
const messageFiles = import.meta.glob('./locales/*/*.json', { import: 'default' })

// dayjs ships its locales as side-effect modules; 'en' is built in
const dayjsLocales = {
  fr: () => import('dayjs/locale/fr'),
  'zh-CN': () => import('dayjs/locale/zh-cn'),
  'zh-TW': () => import('dayjs/locale/zh-tw'),
  ja: () => import('dayjs/locale/ja'),
  de: () => import('dayjs/locale/de'),
  it: () => import('dayjs/locale/it')
}

// Element Plus texts (date picker, pagination, empty states...)
const elementLocales = {
  fr: () => import('element-plus/es/locale/lang/fr'),
  en: () => import('element-plus/es/locale/lang/en'),
  'zh-CN': () => import('element-plus/es/locale/lang/zh-cn'),
  'zh-TW': () => import('element-plus/es/locale/lang/zh-tw'),
  ja: () => import('element-plus/es/locale/lang/ja'),
  de: () => import('element-plus/es/locale/lang/de'),
  it: () => import('element-plus/es/locale/lang/it')
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

function deepMerge(target, source) {
  for (const [key, value] of Object.entries(source)) {
    target[key] = isObject(value) && isObject(target[key]) ? deepMerge(target[key], value) : value
  }
  return target
}

/**
 * Build one language's messages from its files. The file name without .json is the path where
 * its content goes: common.json -> common.*, accounts.form.json containing { "name": ... } ->
 * accounts.form.name. Files sharing a path are deep-merged (accounts.json + accounts.form.json).
 * @param {Array<[string, object]>} files [path, parsed JSON] pairs
 */
export function buildMessages(files) {
  const messages = {}
  for (const [path, content] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const keys = path
      .split('/')
      .pop()
      .replace(/\.json$/, '')
      .split('.')
    const tree = keys.reduceRight((child, key) => ({ [key]: child }), content)
    deepMerge(messages, tree)
  }
  return messages
}

// Restricted storage or navigator access must not break startup or a switch
const attempt = (read) => {
  try {
    return read()
  } catch {
    return undefined
  }
}

/**
 * Plural form from Intl.PluralRules (vue-i18n's default puts 0 in the plural, wrong in French).
 * 2 forms: 'one' -> first, else second. 3 forms (zero | one | many): 0 -> first, 'one' -> second,
 * else third. A single form (ja, zh) is always used.
 */
function pluralRule(code) {
  const rules = new Intl.PluralRules(code)
  return (choice, choicesLength) => {
    const n = Math.abs(choice)
    if (choicesLength < 2) return 0
    if (choicesLength === 2) return rules.select(n) === 'one' ? 0 : 1
    if (n === 0) return 0
    return rules.select(n) === 'one' ? 1 : 2
  }
}

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: detectLocale(
    attempt(() => localStorage.getItem('locale')),
    attempt(() => navigator.languages)
  ),
  fallbackLocale: ['en', 'zh-CN'],
  missingWarn: import.meta.env.DEV,
  fallbackWarn: import.meta.env.DEV,
  datetimeFormats,
  numberFormats,
  pluralRules: Object.fromEntries(CODES.map((code) => [code, pluralRule(code)]))
})

export const currentLocale = computed(() => i18n.global.locale.value)

// Element Plus locale object for <el-config-provider :locale>
export const elementLocale = shallowRef(null)

const loaded = new Set()
let lastRequest = 0

async function loadMessages(code) {
  if (loaded.has(code)) return
  const paths = Object.keys(messageFiles).filter((p) => p.startsWith(`./locales/${code}/`))
  const contents = await Promise.all(paths.map((p) => messageFiles[p]()))
  i18n.global.setLocaleMessage(code, buildMessages(paths.map((p, i) => [p, contents[i]])))
  loaded.add(code)
}

// Optional parts (dayjs, Element Plus): a failed chunk must not block the switch
async function loadOptional(load, what) {
  try {
    return await load()
  } catch (error) {
    if (import.meta.env.DEV) console.warn(`[i18n] ${what} locale failed to load`, error)
    return null
  }
}

/**
 * Load (once) and activate a language; unknown codes fall back to DEFAULT_LOCALE. When calls
 * overlap, the last requested language wins. persist: false leaves the saved choice untouched.
 */
export async function setLocale(code, { persist = true } = {}) {
  if (!CODES.includes(code)) code = DEFAULT_LOCALE
  const request = ++lastRequest
  const [, dayjsLoaded, element] = await Promise.all([
    loadMessages(code),
    dayjsLocales[code] ? loadOptional(dayjsLocales[code], 'dayjs') : true,
    loadOptional(elementLocales[code], 'Element Plus')
  ])
  if (request !== lastRequest) return
  i18n.global.locale.value = code
  if (persist) attempt(() => localStorage.setItem('locale', code))
  document.documentElement.lang = code
  dayjs.locale(dayjsLoaded ? code.toLowerCase() : 'en')
  if (element) elementLocale.value = element.default
  // Failed Element Plus chunk: keep the previous locale, or at startup the one used before i18n
  else if (!elementLocale.value) {
    const fallback = await loadOptional(elementLocales['zh-CN'], 'Element Plus')
    // A later switch may have set it meanwhile
    if (!elementLocale.value && fallback) elementLocale.value = fallback.default
  }
}

/**
 * Startup: load the detected language without saving it. If it fails, load English so the
 * page never shows raw keys.
 */
export async function loadInitialLocale() {
  try {
    await setLocale(i18n.global.locale.value, { persist: false })
  } catch (error) {
    console.error('[i18n] failed to load the language', error)
    await setLocale('en', { persist: false }).catch((e) =>
      console.error('[i18n] failed to load the language', e)
    )
  }
}
