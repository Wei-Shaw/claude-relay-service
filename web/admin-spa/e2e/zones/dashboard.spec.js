import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone dashboard: stat cards, balance summary, model table and the four Chart.js charts.
// Screenshots go to e2e/__screenshots__/dashboard/
const SCREEN = 'dashboard-main'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/

const canvases = (page) => page.locator('canvas')

// Open the dashboard once its four charts are drawn and their animation is over
// The clock starts at a fixed time and then runs, so dates and "updated at" are the same every run
async function openDashboard(page, locale) {
  await page.clock.install({ time: new Date('2026-12-12T10:00:00+08:00') })
  await page.clock.resume()
  await openScreen(page, SCREEN, locale)
  await expect(canvases(page)).toHaveCount(4)
  await expect(page.getByText('claude-sonnet-4-5-20250929')).toBeVisible()
  await page.waitForTimeout(1500)
}

async function capture(page, locale, scheme, width) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme })
  await openDashboard(page, locale)
  const name = `${locale}-${scheme}-${width}`
  await page.screenshot({
    path: `e2e/__screenshots__/dashboard/page-${name}.png`,
    fullPage: true,
    animations: 'disabled'
  })
  // Tooltip of the token trend chart (third point)
  const trend = canvases(page).nth(1)
  await trend.scrollIntoViewIfNeeded()
  const box = await trend.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(600)
  await trend.screenshot({
    path: `e2e/__screenshots__/dashboard/tooltip-${name}.png`,
    animations: 'disabled'
  })
}

// zh-CN: compared by hand with the same captures taken before conversion (must be identical);
// de and ja: the longest and the densest languages; fr, it, en: read for overflow of the model table
for (const locale of ['zh-CN', 'de', 'ja', 'fr', 'it', 'en']) {
  for (const scheme of ['light', 'dark']) {
    for (const width of [360, 1280]) {
      test(`dashboard captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
        await capture(page, locale, scheme, width)
      })
    }
  }
}

// No raw key in the visible text, in every language
forEachLocale(SCREEN, async ({ page }) => {
  await expect(page.getByText('claude-sonnet-4-5-20250929')).toBeVisible()
  const text = await page.locator('body').innerText()
  expect(text.match(RAW_KEY)).toBeNull()
})

test('dashboard : change de langue sans rechargement', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openDashboard(page, 'zh-CN')
  const main = page.locator('main, #app').first()
  await expect(main).toContainText('服务账户')
  await expect(main).toContainText('当前分组：Claude账户')
  await expect(main).toContainText('运行时间: 3天 2小时')
  const chartBefore = await canvases(page).nth(1).screenshot({ animations: 'disabled' })
  await page.evaluate(() => (window.__noReload = true))
  const header = page.locator('.glass-strong').first()
  await header.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  // Texts from the template, from the store (presets, uptime) and from the account group
  await expect(main).toContainText('Comptes de service')
  await expect(main).toContainText('Groupe actuel : comptes Claude')
  await expect(main).toContainText('Disponibilité : 3 j 2 h')
  await expect(page.getByRole('button', { name: '7 j', exact: true })).toBeVisible()
  // Charts are redrawn in the new language
  await page.waitForTimeout(1500)
  const chartAfter = await canvases(page).nth(1).screenshot({ animations: 'disabled' })
  expect(chartAfter.equals(chartBefore)).toBe(false)
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})
