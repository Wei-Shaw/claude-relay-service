import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Claude SDK: the claude-sdk account form (AccountForm.vue), its badge in the account list and the
// Claude mode of an API key. Screenshots go to e2e/__screenshots__/claude-sdk/
const SCREEN = 'claude-sdk'
const KEYS = 'apikeys.components-list'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/

const modal = (page) => page.locator('.modal-content:visible').last()
const button = (page, icon) => page.locator(`button:visible:has(i.${icon})`).first()

async function openSdkForm(page, locale) {
  await openScreen(page, SCREEN, locale)
  await button(page, 'fa-plus').click()
  await modal(page).locator('label:has(input[type="radio"][value="claude-sdk"])').click()
  await expect(modal(page).locator('#claude-sdk-name')).toBeVisible()
}

async function openKeyModal(page, locale) {
  await openScreen(page, KEYS, locale)
  await button(page, 'fa-plus').click()
  await expect(modal(page).locator('input[name="claude-mode"]').first()).toBeAttached()
}

// No raw key, and only the SDK fields (the generic fields of the other platforms are hidden)
forEachLocale(SCREEN, async ({ page }) => {
  await button(page, 'fa-plus').click()
  await modal(page).locator('label:has(input[type="radio"][value="claude-sdk"])').click()
  const form = modal(page)
  await expect(form.locator('#claude-sdk-name')).toBeVisible()
  expect((await form.innerText()).match(RAW_KEY)).toBeNull()
  await expect(form.locator('textarea:visible')).toHaveCount(0)
  expect((await page.locator('table').first().innerText()).match(RAW_KEY)).toBeNull()
})

test('a new API key is Direct by default', async ({ page }) => {
  await openKeyModal(page, 'en')
  await expect(modal(page).locator('input[name="claude-mode"][value="direct"]')).toBeChecked()
  expect((await modal(page).innerText()).match(RAW_KEY)).toBeNull()
})

test('create a claude-sdk account, then sign-in errors are translated', async ({ page }) => {
  await openSdkForm(page, 'fr')
  const created = page.waitForRequest(
    (req) => req.method() === 'POST' && req.url().endsWith('/admin/claude-sdk-accounts')
  )
  await page.route('**/admin/claude-sdk-accounts', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ json: { success: true, data: { id: 'sdk-new', name: 'Max' } } })
      : route.fallback()
  )
  // Container stopped: the server answers 502 with its code
  await page.route('**/admin/claude-sdk-accounts/sdk-new/auth', (route) =>
    route.fulfill({
      status: 502,
      json: { error: 'Claude SDK container unreachable', code: 'CLAUDE_SDK_UNREACHABLE' }
    })
  )
  await modal(page).locator('#claude-sdk-name').fill('Max')
  await modal(page).locator('button.btn-primary:visible').last().click()
  expect((await created).postDataJSON()).toEqual({ name: 'Max', priority: 50, groupIds: [] })
  await expect(modal(page).getByTestId('claude-sdk-auth')).toContainText(
    'Conteneur claude-sdk injoignable'
  )
})

// Captures for the pull request: light, dark, and a 360 px phone
for (const [locale, scheme, width] of [
  ['zh-CN', 'light', 1280],
  ['en', 'light', 1280],
  ['en', 'dark', 1280],
  ['en', 'light', 360]
]) {
  test(`claude-sdk captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
    test.setTimeout(120000)
    await page.setViewportSize({ width, height: 2000 })
    await page.emulateMedia({ colorScheme: scheme })
    const suffix = `${locale}-${scheme}-${width}`
    const shot = async (name, target) => {
      await page.waitForTimeout(500)
      await target.screenshot({
        path: `e2e/__screenshots__/claude-sdk/${name}-${suffix}.png`,
        animations: 'disabled'
      })
    }
    await openSdkForm(page, locale)
    await shot('create', modal(page))
    await modal(page).locator('button:has(i.fa-times)').first().click()
    await expect(page.locator('.modal-content:visible')).toHaveCount(0)
    await page.setViewportSize({ width, height: 1000 })
    await shot('list', page)
  })

  test(`claude mode captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 2000 })
    await page.emulateMedia({ colorScheme: scheme })
    await openKeyModal(page, locale)
    await page.waitForTimeout(500)
    await modal(page)
      .locator('fieldset:has(input[name="claude-mode"])')
      .screenshot({
        path: `e2e/__screenshots__/claude-sdk/api-key-mode-${locale}-${scheme}-${width}.png`,
        animations: 'disabled'
      })
  })
}
