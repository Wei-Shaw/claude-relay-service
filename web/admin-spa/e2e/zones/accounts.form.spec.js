import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone accounts.form: the add / edit account form (AccountForm.vue), opened from the accounts page.
// Screenshots go to e2e/__screenshots__/accounts.form/
const SCREEN = 'accounts.form'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/

const modal = (page) => page.locator('.modal-content:visible').first()
const addButton = (page) =>
  page.locator('button:visible', { has: page.locator('i.fa-plus') }).first()
const editButton = (page) =>
  page.locator('button:visible', { has: page.locator('i.fa-edit') }).first()

async function openAccounts(page, locale) {
  await openScreen(page, SCREEN, locale)
  await expect(addButton(page)).toBeVisible()
}

async function openCreate(page) {
  await addButton(page).click()
  await expect(modal(page)).toBeVisible()
}

async function closeModal(page) {
  await modal(page)
    .locator('button', { has: page.locator('i.fa-times') })
    .first()
    .click()
  await expect(page.locator('.modal-content:visible')).toHaveCount(0)
}

const pickGroup = (page, name) =>
  modal(page)
    .locator('h4', { hasText: new RegExp(`^\\s*${name}\\s*$`) })
    .click()
const pickRadio = (page, value) =>
  modal(page).locator(`label:has(input[type="radio"][value="${value}"])`).first().click()

// Each state of the create form: one platform (and add method) per capture
const CREATE_STATES = {
  claude: async () => {},
  'claude-setup-token': async (page) => pickRadio(page, 'setup-token'),
  'claude-manual': async (page) => pickRadio(page, 'manual'),
  bedrock: async (page) => pickRadio(page, 'bedrock'),
  'claude-console': async (page) => pickRadio(page, 'claude-console'),
  openai: async (page) => pickGroup(page, 'OpenAI'),
  'azure-openai': async (page) => {
    await pickGroup(page, 'OpenAI')
    await pickRadio(page, 'azure_openai')
  },
  gemini: async (page) => pickGroup(page, 'Gemini'),
  'gemini-api': async (page) => {
    await pickGroup(page, 'Gemini')
    await pickRadio(page, 'gemini-api')
  },
  'droid-apikey': async (page) => {
    await pickGroup(page, 'Droid')
    await pickRadio(page, 'apikey')
  },
  'grok-apikey': async (page) => {
    await pickGroup(page, 'Grok')
    await pickRadio(page, 'apikey')
  }
}

async function shot(page, name) {
  await page.waitForTimeout(800)
  await modal(page).screenshot({
    path: `e2e/__screenshots__/accounts.form/${name}.png`,
    animations: 'disabled'
  })
}

// zh-CN: compared by hand with the same captures taken before conversion (must be identical);
// de and ja: the longest and the densest languages; fr, it, en, zh-TW: read for overflow
const CAPTURES = [
  ...['zh-CN', 'de', 'ja'].flatMap((locale) =>
    ['light', 'dark'].flatMap((scheme) => [360, 1280].map((width) => [locale, scheme, width]))
  ),
  ...['fr', 'it', 'en', 'zh-TW'].map((locale) => [locale, 'light', 360])
]

for (const [locale, scheme, width] of CAPTURES) {
  test(`accounts.form captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
    test.setTimeout(120000)
    // Tall viewport: the whole form fits in the modal (max-height 90vh), one image per state
    await page.setViewportSize({ width, height: 4200 })
    await page.emulateMedia({ colorScheme: scheme })
    await openAccounts(page, locale)
    const suffix = `${locale}-${scheme}-${width}`
    for (const [state, select] of Object.entries(CREATE_STATES)) {
      await openCreate(page)
      await select(page)
      await shot(page, `create-${state}-${suffix}`)
      await closeModal(page)
    }
    await editButton(page).click()
    await expect(modal(page)).toBeVisible()
    await shot(page, `edit-claude-${suffix}`)
  })
}

// No raw key in the visible text of the form, in every language
forEachLocale(SCREEN, async ({ page }) => {
  await expect(addButton(page)).toBeVisible()
  for (const state of ['claude', 'claude-manual', 'openai', 'gemini', 'droid-apikey']) {
    await openCreate(page)
    await CREATE_STATES[state](page)
    expect((await modal(page).innerText()).match(RAW_KEY)).toBeNull()
    await closeModal(page)
  }
  await editButton(page).click()
  expect((await modal(page).innerText()).match(RAW_KEY)).toBeNull()
})

test('accounts.form : change de langue sans rechargement', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1200 })
  await openAccounts(page, 'zh-CN')
  await page.evaluate(() => (window.__noReload = true))
  await openCreate(page)
  await pickRadio(page, 'manual')
  const form = modal(page)
  await expect(form).toContainText('添加账户')
  await expect(form).toContainText('30 天')
  await expect(form.getByPlaceholder('请输入 Access Token...')).toBeVisible()
  // The language switcher sits behind the modal overlay: dispatch the clicks without moving the
  // pointer, so the form stays open (and mounted) while the language changes
  const header = page.locator('.glass-strong').first()
  await header.getByRole('button', { name: '选择语言' }).dispatchEvent('click')
  await page.getByRole('option', { name: 'Français' }).dispatchEvent('click')
  await expect(form).toContainText('Ajouter un compte')
  await expect(form).toContainText('30 jours')
  await expect(form).toContainText('Saisie manuelle du jeton')
  await expect(form.getByPlaceholder("Saisissez l'Access Token...")).toBeVisible()
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('accounts.form : message de validation traduit (de)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1200 })
  await openAccounts(page, 'de')
  await openCreate(page)
  await pickGroup(page, 'Grok')
  await pickRadio(page, 'apikey')
  await modal(page).getByRole('button', { name: 'Erstellen' }).click()
  await expect(modal(page)).toContainText('Geben Sie den Kontonamen ein')
})

// Expiration date: d() with the 'long' format minus seconds; zh-CN keeps the text of before i18n
test.describe("accounts.form : date d'expiration", () => {
  test.use({ timezoneId: 'Asia/Shanghai' })
  for (const [locale, text] of [
    ['zh-CN', '将于 2027/01/11 10:00 过期'],
    ['de', 'Läuft am 11.01.2027, 10:00 ab']
  ]) {
    test(`${locale}`, async ({ page }) => {
      await page.clock.install({ time: new Date('2026-12-12T10:00:00+08:00') })
      await page.clock.resume()
      await openAccounts(page, locale)
      await openCreate(page)
      await modal(page).locator('select:has(option[value="30d"])').selectOption('30d')
      await expect(modal(page)).toContainText(text)
    })
  }
})

// Non-regression: the account sent to the server does not depend on the language
const CONSOLE_FIELDS = {
  'zh-CN': { name: '为账户设置一个易识别的名称', key: '请输入API Key' },
  fr: { name: 'Nom facile à reconnaître', key: "Saisissez la clé d'API" }
}

async function createConsoleAccount(page, locale) {
  // Fixed clock (timers still run): the expiration date sent is the same in both runs
  await page.clock.setFixedTime(new Date('2026-12-12T10:00:00+08:00'))
  await openAccounts(page, locale)
  await openCreate(page)
  await pickRadio(page, 'claude-console')
  const form = modal(page)
  await form.getByPlaceholder(CONSOLE_FIELDS[locale].name).fill('Console 01')
  await form.getByPlaceholder(/https:\/\/api\.example\.com/).fill('https://api.example.com')
  await form.getByPlaceholder(CONSOLE_FIELDS[locale].key).fill('sk-test-123')
  await form.locator('select:has(option[value="30d"])').selectOption('30d')
  const request = page.waitForRequest(
    (req) => req.method() === 'POST' && req.url().endsWith('/admin/claude-console-accounts')
  )
  await form.locator('button.btn-primary:visible').last().click()
  return (await request).postDataJSON()
}

test('accounts.form : même compte envoyé en fr et en zh-CN', async ({
  page,
  browser
}, testInfo) => {
  const zh = await createConsoleAccount(page, 'zh-CN')
  // A second, fresh context: reopening the screen in the same page is not reliable
  const context = await browser.newContext(testInfo.project.use)
  const fr = await createConsoleAccount(await context.newPage(), 'fr')
  await context.close()
  expect(zh.name).toBe('Console 01')
  expect(zh.expiresAt).toBeTruthy()
  expect(fr).toStrictEqual(zh)
})
