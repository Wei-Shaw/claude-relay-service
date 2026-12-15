import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Usage switch (switchAt): the column of the account list and the field of the account form.
// Screenshots go to e2e/__screenshots__/accounts.rotation/
const SCREEN = 'accounts.rotation'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/
const DIR = 'e2e/__screenshots__/accounts.rotation'

const modal = (page) => page.locator('.modal-content:visible').first()
const editButton = (page) =>
  page.locator('button:visible', { has: page.locator('i.fa-edit') }).first()

async function open(page, screen, locale) {
  // Fixed clock (then running): the reset times are the same every run
  await page.clock.install({ time: new Date('2026-12-12T10:00:00+08:00') })
  await page.clock.resume()
  await openScreen(page, screen, locale)
  await expect(page.getByText('A01 Claude Max').filter({ visible: true }).first()).toBeVisible()
}

test('no account with a threshold: no column, the list is as before', async ({ page }) => {
  const rotationCalls = []
  page.on('request', (req) => {
    if (req.url().includes('/admin/claude-accounts/rotation')) rotationCalls.push(req.url())
  })
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'accounts.view-list', 'en')
  await expect(page.locator('thead')).toContainText('Usage today')
  await expect(page.locator('thead')).not.toContainText('Usage switch')
  await expect(page.locator('.accounts-container')).not.toContainText('Switch at')
  // Nothing is asked to the server either
  expect(rotationCalls).toEqual([])
})

test('accounts with a threshold: state, reason and gauges', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, SCREEN, 'en')
  await expect(page.locator('thead')).toContainText('Usage switch')
  const table = page.locator('tbody')
  await expect(table).toContainText('Paused')
  await expect(table).toContainText('Switch at 80%')
  await expect(table).toContainText('5h at 84%, back')
  await expect(table).toContainText('Over pace')
  await expect(table).toContainText('Week on pace for 128%')
  await expect(table).toContainText('Day')
  await expect(table).toContainText('Opus')
})

// No raw key in the visible text, in every language
forEachLocale(SCREEN, async ({ page }) => {
  await expect(page.getByText('A01 Claude Max').filter({ visible: true }).first()).toBeVisible()
  await expect(page.locator('.accounts-container')).toContainText('84')
  const text = await page.locator('body').innerText()
  expect(text.match(RAW_KEY)).toBeNull()
})

test('the form sends the chosen threshold, and null when off', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1200 })
  await openScreen(page, 'accounts.form', 'en')
  await editButton(page).click()
  const form = modal(page)
  await expect(form).toContainText('Switch at usage')
  const save = async () => {
    const request = page.waitForRequest(
      (req) => req.method() === 'PUT' && req.url().endsWith('/admin/claude-accounts/acc-claude-1')
    )
    await form.locator('button.btn-primary:visible').last().click()
    return (await request).postDataJSON()
  }
  await form.getByRole('button', { name: '90%', exact: true }).click()
  expect((await save()).switchAt).toBe(90)

  await editButton(page).click()
  await modal(page).getByRole('button', { name: 'Off', exact: true }).click()
  expect((await save()).switchAt).toBeNull()
})

// Captures for the pull request: list (light, dark, 360 px) and the form field
const FIELD_LABEL = { en: 'Switch at usage', 'zh-CN': '用量切换阈值', fr: "Bascule à l'usage" }
for (const locale of Object.keys(FIELD_LABEL)) {
  for (const [scheme, width] of [
    ['light', 1280],
    ['dark', 1280],
    ['light', 360]
  ]) {
    test(`accounts.rotation captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: scheme })
      await open(page, SCREEN, locale)
      await page.waitForTimeout(800)
      const name = `${locale}-${scheme}-${width}`
      if (width >= 768) {
        await page
          .locator('table')
          .first()
          .screenshot({
            path: `${DIR}/list-${name}.png`,
            animations: 'disabled'
          })
      } else {
        await page
          .locator('.accounts-container')
          .screenshot({ path: `${DIR}/cards-${name}.png`, animations: 'disabled' })
      }
      await editButton(page).click()
      await expect(modal(page)).toBeVisible()
      const field = modal(page)
        .locator('label', { hasText: FIELD_LABEL[locale] })
        .locator('xpath=..')
      await page.waitForTimeout(500)
      await field.screenshot({ path: `${DIR}/field-${name}.png`, animations: 'disabled' })
    })
  }
}
