// Checks src/i18n/locales/<code>/<file>.json: same files and keys in every language, same {params}
// and plural forms as English, no empty value, no HTML. Then checks that every literal key used in
// src (t, $t, te, $te, i18n.global.t, keypath) exists in English; keys built at runtime are listed
// without failing. Usage: npm run i18n:check
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'
import { babelParse, compileTemplate, parse as parseSfc, walk } from 'vue/compiler-sfc'

const CODES = ['fr', 'en', 'zh-CN', 'zh-TW', 'ja', 'de', 'it']
const REFERENCE = 'en'
// These languages have no grammatical plural, one form is enough
const SINGLE_FORM_OK = ['ja', 'zh-CN', 'zh-TW']

// A problem worth one line, not a stack trace
class CheckError extends Error {}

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
        if (typeof value !== 'string') {
          errors.push(`${code} ${file} ${key} not a string`)
          continue
        }
        if (!value.trim()) {
          errors.push(`${code} ${file} ${key} empty`)
          continue
        }
        if (value.includes('|') && value.split('|').some((form) => !form.trim())) {
          errors.push(`${code} ${file} ${key} has an empty plural form`)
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

const KEY_FUNCTIONS = new Set(['t', '$t', 'te', '$te'])

const calleeName = (callee) =>
  callee.type === 'Identifier' ? callee.name : !callee.computed && callee.property?.name

// Literal keys of a key argument ('a.b', `a.b`, cond ? 'a.b' : 'c.d'), or null if built at runtime
function literalKeys(node) {
  if (node.type === 'StringLiteral') return [node.value]
  if (node.type === 'TemplateLiteral' && !node.expressions.length)
    return [node.quasis[0].value.cooked]
  if (node.type === 'ConditionalExpression') {
    const a = literalKeys(node.consequent)
    const b = literalKeys(node.alternate)
    return a && b ? [...a, ...b] : null
  }
  return null
}

// JS code -> { keys: [...], dynamic: [source of each non-literal key argument] }
function keyUsagesInCode(code, out) {
  const ast = babelParse(code, { sourceType: 'module', plugins: ['jsx'] })
  walk(ast.program, {
    enter(node) {
      let arg
      if (node.type === 'CallExpression' && KEY_FUNCTIONS.has(calleeName(node.callee))) {
        arg = node.arguments[0]
      } else if (
        node.type === 'ObjectProperty' &&
        (node.key.name || node.key.value) === 'keypath'
      ) {
        arg = node.value
      }
      if (!arg) return
      const keys = literalKeys(arg)
      if (keys) out.keys.push(...keys)
      // Compiled templates prefix identifiers: show them as written
      else
        out.dynamic.push(code.slice(arg.start, arg.end).replace(/\b(_ctx|\$setup|\$props)\./g, ''))
    }
  })
  return out
}

/**
 * @param {string} source content of a .vue or .js file
 * @param {string} filename used to tell .vue from .js
 * @returns {{ keys: string[], dynamic: string[] }}
 */
export function findKeyUsages(source, filename) {
  const out = { keys: [], dynamic: [] }
  if (!filename.endsWith('.vue')) return keyUsagesInCode(source, out)
  const { descriptor } = parseSfc(source, { filename })
  for (const block of [descriptor.script, descriptor.scriptSetup]) {
    if (block) keyUsagesInCode(block.content, out)
  }
  if (descriptor.template) {
    const { code } = compileTemplate({
      source: descriptor.template.content,
      filename,
      id: filename
    })
    keyUsagesInCode(code, out)
  }
  return out
}

/**
 * @param {Record<string, object>} enFiles { <fileName>: parsed JSON } of the reference language
 * @param {Record<string, string>} sources { <path>: file content }
 * @returns {{ errors: string[], dynamic: string[] }} unknown keys (errors) and runtime-built keys
 */
export function checkKeyUsage(enFiles, sources) {
  const known = new Set()
  for (const [file, content] of Object.entries(enFiles)) {
    const base = file.replace(/\.json$/, '')
    for (const key of Object.keys(flatten(content))) known.add(`${base}.${key}`)
  }
  const errors = []
  const dynamic = []
  for (const [path, source] of Object.entries(sources)) {
    const usage = findKeyUsages(source, path)
    for (const key of new Set(usage.keys)) {
      if (!known.has(key)) errors.push(`${path} uses unknown key ${key}`)
    }
    for (const expr of usage.dynamic) dynamic.push(`${path} ${expr}`)
  }
  return { errors, dynamic }
}

export function readTree(dir) {
  const tree = {}
  for (const code of CODES) {
    tree[code] = {}
    const codeDir = join(dir, code)
    if (!existsSync(codeDir)) throw new CheckError(`${code} missing locale directory`)
    for (const file of readdirSync(codeDir).filter((f) => f.endsWith('.json'))) {
      try {
        tree[code][file] = JSON.parse(readFileSync(join(codeDir, file), 'utf8'))
      } catch (e) {
        throw new CheckError(`${code} ${file} invalid JSON: ${e.message}`)
      }
    }
  }
  return tree
}

// Source files that may use keys (tests and locale files excluded)
function readSources(dir, root = dir, out = {}) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== 'locales') readSources(path, root, out)
    } else if (/\.(vue|js)$/.test(entry.name)) {
      out[relative(root, path)] = readFileSync(path, 'utf8')
    }
  }
  return out
}

function main() {
  const src = fileURLToPath(new URL('../src', import.meta.url))
  const tree = readTree(join(src, 'i18n/locales'))
  const errors = checkLocales(tree)
  const usage = checkKeyUsage(tree[REFERENCE], readSources(src))
  errors.push(...usage.errors)
  if (usage.dynamic.length) {
    console.log(`Keys built at runtime (not checked, ${usage.dynamic.length}):`)
    usage.dynamic.forEach((d) => console.log(`  ${d}`))
  }
  errors.forEach((e) => console.error(e))
  console.log(errors.length ? `${errors.length} i18n error(s)` : 'i18n: OK')
  return errors.length ? 1 : 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exit(main())
  } catch (e) {
    if (!(e instanceof CheckError)) throw e
    console.error(e.message)
    process.exit(1)
  }
}
