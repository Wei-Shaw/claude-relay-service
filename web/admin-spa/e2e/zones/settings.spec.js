import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone settings: the five sections of the settings page, the notification platform form (one
// state per platform type), the edit form. Screenshots go to
// e2e/__screenshots__/settings/. The delete and reset confirmations are not captured: upstream renders
// ConfirmModal inside the platform form (v-if), so they never show on their own
const SCREEN = 'settings'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/

test.use({ timezoneId: 'UTC' })

const container = (page) => page.locator('.settings-container')
const nav = (page, i) => container(page).locator('nav button').nth(i)
const modal = (page) => page.locator('.max-w-2xl.rounded-2xl')
const visible = (page, icon) => page.locator(`button:has(.${icon}):visible`).first()

// Settings section n, with its content loaded
const section = (i, ready) => ({
  open: async (page) => {
    await nav(page, i).click()
    await expect(container(page).locator(ready).filter({ visible: true }).first()).toBeVisible()
    return container(page)
  },
  close: async () => {}
})

// Add form switched to a platform type
const addForm = (type, extra = async () => {}) => ({
  open: async (page) => {
    await nav(page, 1).click()
    await visible(page, 'fa-plus').click()
    await modal(page).locator('select').first().selectOption(type)
    await extra(page)
    return modal(page)
  },
  close: async (page) => {
    await modal(page).locator('button:has(.fa-times)').last().click()
    await expect(modal(page)).toHaveCount(0)
  }
})

// Each state: open() returns the element to capture, close() goes back to the page
const STATES = {
  branding: section(0, '.table-container, .glass-card'),
  webhook: section(1, 'button:has(.fa-vial)'),
  claude: section(2, 'code'),
  serviceRates: section(3, 'input[type="number"]'),
  modelPricing: section(4, 'tbody tr td'),
  addWechat: addForm('wechat_work'),
  addTelegram: addForm('telegram'),
  addBark: addForm('bark'),
  addSmtp: addForm('smtp'),
  addDingtalk: addForm('dingtalk', (page) => modal(page).locator('#enableSign').check()),
  edit: {
    open: async (page) => {
      await nav(page, 1).click()
      await visible(page, 'fa-edit').click()
      return modal(page)
    },
    close: async (page) => {
      await modal(page).locator('button:has(.fa-times)').last().click()
      await expect(modal(page)).toHaveCount(0)
    }
  }
}

async function openSettings(page, locale) {
  await openScreen(page, SCREEN, locale)
  await expect(container(page).locator('nav')).toBeVisible()
}

// Visit every state in turn; visit(name, element) runs while the state is open
async function eachState(page, visit) {
  for (const [name, { open, close }] of Object.entries(STATES)) {
    const target = await open(page)
    await expect(target).toBeVisible()
    await visit(name, target)
    await close(page)
    await expect(page.locator('.modal-content, .max-w-2xl.rounded-2xl')).toHaveCount(0)
  }
}

async function capture(page, locale, scheme, width) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme })
  await openSettings(page, locale)
  // The fixed page background, seen through rounded corners, would depend on the scroll position
  await page.addStyleTag({
    content: '* { background-attachment: scroll !important; scroll-behavior: auto !important; }'
  })
  await eachState(page, async (name, target) => {
    // No hover highlight left by the last click
    await page.mouse.move(0, 0)
    await target.screenshot({
      path: `e2e/__screenshots__/settings/${name}-${locale}-${scheme}-${width}.png`,
      animations: 'disabled'
    })
  })
}

// zh-CN: compared by hand with the same captures taken before conversion (must be identical);
// de and ja: the longest and the densest languages, read for overflow
for (const locale of ['zh-CN', 'de', 'ja']) {
  for (const scheme of ['light', 'dark']) {
    for (const width of [360, 1280]) {
      test(`settings captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
        await capture(page, locale, scheme, width)
      })
    }
  }
}

// No raw key in the visible text of any state, in every language
forEachLocale(SCREEN, async ({ page }) => {
  await openSettings(page)
  await eachState(page, async () => {
    const text = await page.locator('body').innerText()
    expect(text.match(RAW_KEY)).toBeNull()
  })
})

test('settings : change de langue sans rechargement', async ({ page }) => {
  await openSettings(page, 'zh-CN')
  await nav(page, 4).click()
  await expect(container(page)).toContainText('其他')
  await nav(page, 1).click()
  await expect(container(page)).toContainText('账号异常')
  await page.evaluate(() => (window.__noReload = true))
  await page.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  await expect(nav(page, 0)).toContainText('Image de marque')
  await expect(container(page)).toContainText('Erreur de compte')
  await expect(container(page)).toContainText('Non configuré')
  await nav(page, 4).click()
  await expect(container(page)).toContainText('Autres')
  await nav(page, 2).click()
  await expect(container(page)).toContainText('Fonctionnement')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

// Validation message built from the store (icon file) in the current language
test('settings : erreur de fichier d’icône en allemand', async ({ page }) => {
  await openSettings(page, 'de')
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: 'icon.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('x')
    })
  await expect(page.getByText('Nicht unterstützter Dateityp', { exact: false })).toBeVisible()
})

// What a user types and picks reaches the server unchanged whatever the language
async function sentPayloads(browser, baseURL, locale) {
  const context = await browser.newContext({ baseURL })
  const page = await context.newPage()
  await openSettings(page, locale)

  await nav(page, 1).click()
  await visible(page, 'fa-plus').click()
  await modal(page).locator('select').first().selectOption('dingtalk')
  await modal(page).locator('input[type="url"]').fill('https://oapi-dingtalk.example/robot/send')
  const created = page.waitForRequest(
    (r) => r.method() === 'POST' && new URL(r.url()).pathname.endsWith('/admin/webhook/platforms')
  )
  await modal(page).locator('button').last().click()
  const platform = (await created).postDataJSON()
  await expect(modal(page)).toHaveCount(0)

  await nav(page, 0).click()
  await page.locator('input[maxlength="100"]:visible').first().fill('Mon relais')
  const saved = page.waitForRequest(
    (r) => r.method() === 'PUT' && new URL(r.url()).pathname.endsWith('/admin/oem-settings')
  )
  await visible(page, 'fa-save').click()
  const oem = (await saved).postDataJSON()

  await context.close()
  return { platform, oem }
}

test('settings : données envoyées identiques en de et en zh-CN', async ({ browser, baseURL }) => {
  const zh = await sentPayloads(browser, baseURL, 'zh-CN')
  const de = await sentPayloads(browser, baseURL, 'de')
  expect(de.platform.type).toBe('dingtalk')
  expect(de.platform.url).toBe('https://oapi-dingtalk.example/robot/send')
  expect(de.oem.siteName).toBe('Mon relais')
  expect(de).toEqual(zh)
})
