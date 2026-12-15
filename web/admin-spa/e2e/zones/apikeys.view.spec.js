import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone apikeys.view: the API key list (active and deleted tabs) and a key's usage records.
// Two fixtures: apikeys.view-list (four keys covering the binding, limit, expiry and last-usage
// cases, model stats of key-1, three deleted keys) and apikeys.view-usage (three records).
// Screenshots go to e2e/__screenshots__/apikeys.view/
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/
const NOW = new Date('2026-12-12T10:00:00+08:00')

// Browser language and time zone fixed: dates written without a locale (toLocaleDateString())
// and relative times ("5 分钟前") are the same on every run
test.use({ timezoneId: 'Asia/Shanghai', locale: 'zh-CN' })

const card = (page) => page.locator('.tab-content > .card')
const toolbar = (page) => page.locator('.tab-panel > div').first()
const keyRow = (page, name) => page.locator('tr.table-row', { hasText: name })
const dropdownMenu = (page) => page.locator('body > .fixed.z-\\[9999\\]')
const confirmModal = (page) => page.locator('.modal-content')

// Each flow visits its states in order; shot(name, element) runs while a state is shown
const FLOWS = {
  'apikeys.view-list': async (page, shot, width) => {
    await shot('list', card(page))
    // Time range options
    await toolbar(page).locator('.cursor-pointer').first().click()
    await shot('timeRange', dropdownMenu(page))
    await page.keyboard.press('Escape')
    await page.mouse.click(5, 5)
    await expect(dropdownMenu(page)).toHaveCount(0)
    // Selection mode: batch buttons with the selected count
    await toolbar(page).locator('button:has(.fa-check-square)').click()
    await page.locator('input[type="checkbox"][value="key-1"]:visible').check()
    await shot('selection', toolbar(page))
    if (width >= 768) {
      // Model stats of key-1, then the "more actions" menu and the disable confirmation
      const row = keyRow(page, 'prod-backend')
      await row.locator('button:visible:has(i.fa-chevron-down)').click()
      const stats = page.locator('tr', { has: page.locator('.fa-chart-pie') })
      await expect(stats.locator('.fa-calculator')).toBeVisible()
      await shot('modelStats', stats)
      await row.locator('button:has(.fa-ellipsis-v)').click()
      await shot('actions', dropdownMenu(page))
      await dropdownMenu(page).locator('button:has(.fa-ban)').click()
    } else {
      await card(page).locator('.md\\:hidden button:has(.fa-ban)').first().click()
    }
    await shot('confirm', confirmModal(page))
    await confirmModal(page).locator('button').first().click()
    await expect(confirmModal(page)).toHaveCount(0)
    // Deleted tab
    await page.locator('nav button').nth(1).click()
    await expect(page.locator('.tab-panel tbody tr')).toHaveCount(3)
    await shot('deleted', card(page))
  },
  'apikeys.view-usage': async (page, shot) => {
    await shot('usage', page.locator('.space-y-4.p-4'))
  }
}

async function open(page, screen, locale) {
  await page.clock.setFixedTime(NOW)
  await openScreen(page, screen, locale)
  if (screen === 'apikeys.view-list') {
    await expect(page.getByText('prod-backend').filter({ visible: true }).first()).toBeVisible()
    // Stats and last usage are loaded after the list
    await expect(page.getByText('$12.34').filter({ visible: true }).first()).toBeVisible()
    await expect(page.getByText('Claude Main').filter({ visible: true }).first()).toBeVisible()
  } else {
    await expect(page.getByText('claude-haiku-4-5').filter({ visible: true }).first()).toBeVisible()
  }
}

for (const screen of Object.keys(FLOWS)) {
  // zh-CN: compared with the same captures taken before conversion (must be identical);
  // de and ja: the longest and the densest languages, read for overflow
  for (const locale of ['zh-CN', 'de', 'ja']) {
    for (const scheme of ['light', 'dark']) {
      for (const width of [360, 1280]) {
        test(`captures ${screen} ${locale} ${scheme} ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 })
          await page.emulateMedia({ colorScheme: scheme })
          await open(page, screen, locale)
          await page.addStyleTag({ content: '#toast-container { display: none !important }' })
          await FLOWS[screen](
            page,
            async (name, target) => {
              await expect(target).toBeVisible()
              // No hover state, transitions (menus, shadows) over
              await page.mouse.move(0, 0)
              await page.waitForTimeout(400)
              await target.screenshot({
                path: `e2e/__screenshots__/apikeys.view/${screen}-${name}-${locale}-${scheme}-${width}.png`,
                animations: 'disabled'
              })
            },
            width
          )
        })
      }
    }
  }

  // No raw key in the visible text of any state, in every language
  forEachLocale(screen, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await expect(page.locator('#app').first()).toBeVisible()
    await FLOWS[screen](
      page,
      async (name, target) => {
        await expect(target).toBeVisible()
        const text = await page.locator('body').innerText()
        expect(text.match(RAW_KEY), name).toBeNull()
      },
      1280
    )
  })
}

// Texts from the template, from computed options, from the script (relative times, bindings)
test('apikeys.view : change de langue sans rechargement', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'apikeys.view-list', 'zh-CN')
  await expect(card(page)).toContainText('活跃 API Keys')
  await expect(card(page)).toContainText('5 分钟前')
  await expect(card(page)).toContainText('🔒 专属-Claude Main')
  await page.evaluate(() => (window.__noReload = true))
  await page.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  await expect(page.locator('nav button').first()).toContainText('Actives')
  await expect(card(page)).toContainText('il y a 5 minutes')
  await expect(card(page)).toContainText('🔒 Dédié-Claude Main')
  await expect(card(page)).toContainText('Groupe-Gemini Pool')
  await expect(card(page)).toContainText('Limite quotidienne')
  await expect(toolbar(page)).toContainText("Aujourd'hui")
  await expect(toolbar(page)).toContainText('Nom de clé')
  await toolbar(page).locator('.cursor-pointer').first().click()
  await expect(dropdownMenu(page)).toContainText('7 derniers jours')
  await page.mouse.click(5, 5)
  // Model stats presets are built when a row is expanded, before the switch here
  await keyRow(page, 'prod-backend').locator('button:visible:has(i.fa-chevron-down)').click()
  await page.getByRole('button', { name: 'Sélectionner' }).click()
  await page.getByRole('button', { name: 'Choisir la langue' }).click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await expect(page.getByRole('button', { name: '7 Tage', exact: true })).toBeVisible()
  await expect(toolbar(page)).toContainText('Auswahl aufheben')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('apikeys.usage : change de langue sans rechargement', async ({ page }) => {
  await open(page, 'apikeys.view-usage', 'zh-CN')
  await expect(page.locator('.space-y-4.p-4')).toContainText('平均费用/次')
  await page.evaluate(() => (window.__noReload = true))
  await page.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await expect(page.locator('.space-y-4.p-4')).toContainText('Average cost per request')
  await expect(page.locator('.space-y-4.p-4')).toContainText('Unknown account')
  await expect(page.locator('.space-y-4.p-4')).toContainText('3 records')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})
