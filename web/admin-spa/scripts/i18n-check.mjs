// Checks src/i18n/locales/<code>/<file>.json: same files and keys in every language, same {params}
// and plural forms as English, no empty value, no HTML. Usage: npm run i18n:check
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const CODES = ['fr', 'en', 'zh-CN', 'zh-TW', 'ja', 'de', 'it']
const REFERENCE = 'en'
// These languages have no grammatical plural, one form is enough
const SINGLE_FORM_OK = ['ja', 'zh-CN', 'zh-TW']

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// { a: { b: 'x' } } -> { 'a.b': 'x' }
function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    if (isObject(v)) flatten(v, `${prefix}${k}.`, out)
    else out[`${prefix}${k}`] = v
  }
  return out
}

const paramsOf = (s) => new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))

/**
 * @param {Record<string, Record<string, object>>} tree { <code>: { <fileName>: parsed JSON } }
 * @returns {string[]} one message per problem, each starting with "<code> <file> <key>"
 */
export function checkLocales(tree) {
  const errors = []
  const flat = {}
  const files = new Set()
  for (const code of CODES) {
    flat[code] = {}
    for (const [file, content] of Object.entries(tree[code] || {})) {
      files.add(file)
      flat[code][file] = flatten(content)
    }
  }

  for (const file of [...files].sort()) {
    const keys = new Set(CODES.flatMap((c) => Object.keys(flat[c][file] || {})))
    for (const code of CODES) {
      const own = flat[code][file] || {}
      for (const key of [...keys].sort()) {
        const value = own[key]
        if (value === undefined) {
          errors.push(`${code} ${file} ${key} missing`)
          continue
        }
        if (typeof value !== 'string' || !value.trim()) {
          errors.push(`${code} ${file} ${key} empty`)
          continue
        }
        if (value.includes('<')) errors.push(`${code} ${file} ${key} contains HTML`)
        const ref = flat[REFERENCE][file]?.[key]
        if (code === REFERENCE || typeof ref !== 'string') continue
        const refParams = paramsOf(ref)
        const params = paramsOf(value)
        for (const p of refParams) {
          if (!params.has(p)) errors.push(`${code} ${file} ${key} parameter {${p}} missing`)
        }
        for (const p of params) {
          if (!refParams.has(p)) errors.push(`${code} ${file} ${key} parameter {${p}} not in en`)
        }
        const forms = value.split('|').length
        const refForms = ref.split('|').length
        if (forms !== refForms && !(forms === 1 && SINGLE_FORM_OK.includes(code))) {
          errors.push(`${code} ${file} ${key} has ${forms} plural forms, en has ${refForms}`)
        }
      }
    }
  }
  return errors
}

function readTree(dir) {
  const tree = {}
  for (const code of CODES) {
    tree[code] = {}
    const codeDir = join(dir, code)
    for (const file of readdirSync(codeDir).filter((f) => f.endsWith('.json'))) {
      tree[code][file] = JSON.parse(readFileSync(join(codeDir, file), 'utf8'))
    }
  }
  return tree
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = fileURLToPath(new URL('../src/i18n/locales', import.meta.url))
  const errors = checkLocales(readTree(dir))
  errors.forEach((e) => console.error(e))
  console.log(errors.length ? `${errors.length} i18n error(s)` : 'i18n: OK')
  process.exit(errors.length ? 1 : 0)
}
