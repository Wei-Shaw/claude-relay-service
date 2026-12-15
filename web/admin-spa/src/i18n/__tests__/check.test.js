import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  checkKeyUsage,
  checkLocales,
  findKeyUsages,
  readTree
} from '../../../scripts/i18n-check.mjs'
import { LOCALES } from '../locales.js'

// Same file content in every language, then per-test overrides
const build = (overrides = {}) => {
  const tree = {}
  for (const { code } of LOCALES) {
    tree[code] = {
      'common.json': { ok: 'OK', items: '{count} item | {count} items' },
      'accounts.form.json': { form: { name: 'Name' } }
    }
  }
  for (const [code, files] of Object.entries(overrides)) Object.assign(tree[code], files)
  return tree
}

describe('checkLocales', () => {
  it('reports nothing for a consistent tree', () => {
    expect(checkLocales(build())).toEqual([])
  })

  it('reports a missing key', () => {
    const tree = build({ fr: { 'accounts.form.json': { form: {} } } })
    expect(checkLocales(tree)).toEqual(['fr accounts.form.json form.name missing'])
  })

  it('reports a key present in one language only as missing in the others', () => {
    const tree = build({
      de: { 'common.json': { ok: 'OK', items: 'a {count} | b {count}', x: 'x' } }
    })
    const errors = checkLocales(tree)
    expect(errors).toHaveLength(6)
    expect(errors).toContain('fr common.json x missing')
  })

  it('reports a missing file', () => {
    const tree = build()
    delete tree.it['common.json']
    const errors = checkLocales(tree)
    expect(errors).toHaveLength(2)
    expect(errors).toContain('it common.json ok missing')
    expect(errors).toContain('it common.json items missing')
  })

  it('reports a missing parameter', () => {
    const tree = build({ de: { 'common.json': { ok: 'OK', items: 'Eintrag | Einträge' } } })
    expect(checkLocales(tree)).toEqual(['de common.json items parameter {count} missing'])
  })

  it('reports an extra parameter', () => {
    const tree = build({ de: { 'common.json': { ok: 'OK {n}', items: 'a {count} | b {count}' } } })
    expect(checkLocales(tree)).toEqual(['de common.json ok parameter {n} not in en'])
  })

  it('reports a different number of plural forms', () => {
    const tree = build({ fr: { 'common.json': { ok: 'OK', items: '{count} élément' } } })
    expect(checkLocales(tree)).toEqual(['fr common.json items has 1 plural forms, en has 2'])
  })

  it('accepts a single plural form for ja, zh-CN and zh-TW', () => {
    const one = { 'common.json': { ok: 'OK', items: '{count}' } }
    expect(checkLocales(build({ ja: one, 'zh-CN': one, 'zh-TW': one }))).toEqual([])
  })

  it('reports an empty value', () => {
    const tree = build({ it: { 'common.json': { ok: ' ', items: 'a {count} | b {count}' } } })
    expect(checkLocales(tree)).toEqual(['it common.json ok empty'])
  })

  it('reports HTML', () => {
    const tree = build({
      en: { 'common.json': { ok: 'a <b>x</b>', items: 'a {count} | b {count}' } }
    })
    expect(checkLocales(tree)).toEqual(['en common.json ok contains HTML'])
  })

  it('reports a value that is not a string', () => {
    const tree = build({ it: { 'common.json': { ok: 3, items: 'a {count} | b {count}' } } })
    expect(checkLocales(tree)).toEqual(['it common.json ok not a string'])
  })

  it('reports an empty plural form', () => {
    const tree = build({ fr: { 'common.json': { ok: 'OK', items: '{count} élément |' } } })
    expect(checkLocales(tree)).toEqual(['fr common.json items has an empty plural form'])
  })
})

describe('readTree', () => {
  it('names a missing locale directory', () => {
    const dir = mkdtempSync(join(tmpdir(), 'i18n-check-'))
    mkdirSync(join(dir, 'fr'))
    writeFileSync(join(dir, 'fr', 'common.json'), '{}')
    expect(() => readTree(dir)).toThrow(/^en missing locale directory$/)
  })

  it('names a malformed JSON file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'i18n-check-'))
    mkdirSync(join(dir, 'fr'))
    writeFileSync(join(dir, 'fr', 'common.json'), '{ "ok": }')
    expect(() => readTree(dir)).toThrow(/^fr common\.json invalid JSON: /)
  })
})

describe('findKeyUsages', () => {
  it('finds literal keys in script and template, and lists runtime-built ones', () => {
    const sfc = `<template>
  <p :title="$t('a.title')">{{ t(ok ? 'a.yes' : 'a.no') }}</p>
  <i18n-t keypath="a.sentence" tag="p" />
  <span>{{ t(\`a.\${kind}\`) }}</span>
</template>
<script setup>
const msg = i18n.global.t('a.script')
const has = te(\`a.plain\`)
const other = t('a.' + name)
</script>`
    const usage = findKeyUsages(sfc, 'X.vue')
    expect(usage.keys.sort()).toEqual(
      ['a.no', 'a.plain', 'a.script', 'a.sentence', 'a.title', 'a.yes'].sort()
    )
    expect(usage.dynamic.sort()).toEqual(["'a.' + name", '`a.${kind}`'].sort())
  })

  it('reads plain JS files', () => {
    expect(findKeyUsages("t('a.b', { n: 1 })", 'x.js')).toEqual({ keys: ['a.b'], dynamic: [] })
  })
})

describe('checkKeyUsage', () => {
  const en = { 'common.json': { ok: 'OK' }, 'accounts.form.json': { name: 'Name' } }

  it('accepts keys that exist in en, file name included', () => {
    const sources = { 'a.js': "t('common.ok'); t('accounts.form.name')" }
    expect(checkKeyUsage(en, sources)).toEqual({ errors: [], dynamic: [] })
  })

  it('reports an unknown key once per file and lists dynamic keys without failing', () => {
    const sources = { 'a.js': "t('common.nope'); t('common.nope'); t(key)" }
    expect(checkKeyUsage(en, sources)).toEqual({
      errors: ['a.js uses unknown key common.nope'],
      dynamic: ['a.js key']
    })
  })
})
