import { describe, expect, it } from 'vitest'
import { checkLocales } from '../../../scripts/i18n-check.mjs'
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
})
