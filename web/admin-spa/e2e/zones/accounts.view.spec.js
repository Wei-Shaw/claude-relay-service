import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { LOCALES } from '../../src/i18n/locales.js'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone accounts.view: the account list (table, cards, filters, menus, stats, confirmation) and
// the account usage records page. Screenshots go to e2e/__screenshots__/accounts.view/
const LIST = 'accounts.view-list'
const USAGE = 'accounts.view-usage'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/
const DIR = 'e2e/__screenshots__/accounts.view'

// Fixed clock (then running) so relative times and "expiring soon" are the same every run
async function open(page, screen, locale) {
  await page.clock.install({ time: new Date('2026-12-12T10:00:00+08:00') })
  await page.clock.resume()
  await openScreen(page, screen, locale)
  const marker = screen === LIST ? 'A01 Claude Max' : 'claude-opus-4-1-20250805'
  await expect(page.getByText(marker).filter({ visible: true }).first()).toBeVisible()
  await page.waitForTimeout(800)
}

const shot = (page, name) =>
  page.screenshot({ path: `${DIR}/${name}.png`, fullPage: true, animations: 'disabled' })

// Close an overlay (dropdown, tooltip) by clicking an empty spot of the page, back to the top
// so that viewport captures start from the same scroll position
async function dismiss(page) {
  await page.mouse.click(5, 5)
  await resetScroll(page)
}

async function resetScroll(page) {
  await page.evaluate(() => {
    window.scrollTo(0, 0)
    const table = document.querySelector('.table-container')
    if (table) table.scrollLeft = 0
  })
  await page.waitForTimeout(200)
}

async function captureList(page, locale, scheme, width) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme })
  await open(page, LIST, locale)
  const name = `${locale}-${scheme}-${width}`
  await shot(page, `list-${name}`)

  // Sort, platform and status dropdowns (CustomDropdown, found by their icons)
  for (const [state, icon] of [
    ['sort', '.fa-sort-amount-up'],
    ['platform', '.fa-server'],
    ['status', '.fa-check-circle']
  ]) {
    await page
      .locator('.accounts-container .cursor-pointer')
      .filter({ has: page.locator(icon) })
      .first()
      .click()
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${DIR}/${state}-${name}.png`, animations: 'disabled' })
    await dismiss(page)
  }

  if (width >= 768) {
    // Help tooltip of the session window column
    await page.locator('thead .fa-question-circle').hover()
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${DIR}/tooltip-${name}.png`, animations: 'disabled' })
    await dismiss(page)

    // Right part of the table (session windows, last used, proxy, expiry)
    await page.locator('.table-container').evaluate((el) => (el.scrollLeft = el.scrollWidth))
    await page.waitForTimeout(300)
    await page.locator('.table-wrapper').screenshot({
      path: `${DIR}/table-right-${name}.png`,
      animations: 'disabled'
    })
    await page.locator('.table-container').evaluate((el) => (el.scrollLeft = 0))

    // "More actions" menu of the first row (shown when the table scrolls horizontally)
    const more = page.locator('tbody button:has(.fa-ellipsis-v)').first()
    if (await more.isVisible()) {
      await more.click()
      await page.waitForTimeout(300)
      await page.screenshot({ path: `${DIR}/actions-${name}.png`, animations: 'disabled' })
      await dismiss(page)
    }
  }

  // Selection mode, then the statistics dialog
  await page.locator('button:has(.fa-check-square)').click()
  await page.locator('.accounts-container input[type="checkbox"]:visible').nth(1).check()
  await resetScroll(page)
  await shot(page, `select-${name}`)
  await page.locator('button:has(.fa-times)').first().click()
  await dismiss(page)

  await page.locator('button:has(.fa-chart-bar)').click()
  await expect(page.locator('.el-dialog')).toBeVisible()
  await resetScroll(page)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${DIR}/stats-${name}.png`, animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(page.locator('.el-dialog')).toBeHidden()
  await resetScroll(page)

  // Delete confirmation: delete button of the last card, or last item of the row's menu
  const trash = page.locator('button:has(.fa-trash):visible')
  if (await trash.count()) await trash.last().click()
  else {
    await page.locator('tbody button:has(.fa-ellipsis-v)').last().click()
    await page.locator('body > .fixed button:has(.fa-trash)').click()
  }
  await expect(page.locator('.modal')).toBeVisible()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${DIR}/confirm-${name}.png`, animations: 'disabled' })
}

async function captureUsage(page, locale, scheme, width) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme })
  await open(page, USAGE, locale)
  await shot(page, `usage-${locale}-${scheme}-${width}`)
}

// zh-CN: compared with the same captures taken before conversion (must be identical);
// de and ja: the longest and the densest languages; fr, it, en: read for overflow
for (const locale of ['zh-CN', 'de', 'ja', 'fr', 'it', 'en', 'zh-TW']) {
  for (const scheme of ['light', 'dark']) {
    for (const width of [360, 1280]) {
      test(`accounts.view captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
        test.setTimeout(90000)
        await captureList(page, locale, scheme, width)
      })
      test(`accounts.view usage captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
        await captureUsage(page, locale, scheme, width)
      })
    }
  }
}

// No raw key in the visible text, in every language: list (with the stats dialog) and records
forEachLocale(LIST, async ({ page }) => {
  await expect(page.getByText('A01 Claude Max').filter({ visible: true }).first()).toBeVisible()
  await page.locator('button:has(.fa-chart-bar)').click()
  await expect(page.locator('.el-dialog')).toBeVisible()
  const text = await page.locator('body').innerText()
  expect(text.match(RAW_KEY)).toBeNull()
})

forEachLocale(USAGE, async ({ page }) => {
  await expect(
    page.getByText('claude-opus-4-1-20250805').filter({ visible: true }).first()
  ).toBeVisible()
  const text = await page.locator('body').innerText()
  expect(text.match(RAW_KEY)).toBeNull()
})

async function switchToFrench(page) {
  await page.evaluate(() => (window.__noReload = true))
  const header = page.locator('.glass-strong').first()
  await header.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
}

test('accounts.view : change de langue sans rechargement', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, LIST, 'zh-CN')
  const main = page.locator('.accounts-container')
  await expect(main).toContainText('账户管理')
  await expect(main).toContainText('不可路由：触发限流（约 1小时35分钟 后恢复）')
  await expect(main).toContainText('5小时使用量接近限制，已自动停止调度')
  await expect(main).toContainText('按名称排序')
  await switchToFrench(page)
  // Template, computed options, reasons built in the script, relative times
  await expect(main).toContainText('Gestion des comptes')
  await expect(main).toContainText('Trier par nom')
  await expect(main).toContainText(
    'Non routable\u00a0: Débit limité (reprise dans environ 1\u00a0h\u00a035\u00a0min)'
  )
  await expect(main).toContainText(
    'Limite de 5 h presque atteinte, planification arrêtée automatiquement'
  )
  await expect(main).toContainText('il y a 30\u00a0min')
  await expect(main).toContainText('Réinitialisation dans 2\u00a0j\u00a05\u00a0h')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('accounts.view usage : change de langue sans rechargement', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, USAGE, 'zh-CN')
  await expect(page.locator('main, #app').first()).toContainText('账户请求详情时间线')
  await switchToFrench(page)
  const main = page.locator('main, #app').first()
  await expect(main).toContainText('Chronologie des requêtes du compte')
  await expect(main).toContainText('Canal\u00a0: Claude (officiel)')
  await expect(main).toContainText('2 enregistrements')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

// 临时暂停 (lifts by itself) and 已暂停 (to re-enable by hand) must read differently in every language
test('accounts.view : pause temporaire et pause manuelle distinctes', () => {
  for (const { code } of LOCALES) {
    const url = new URL(`../../src/i18n/locales/${code}/accounts.view.json`, import.meta.url)
    const { status } = JSON.parse(readFileSync(url, 'utf8'))
    expect(status.tempPaused, code).not.toBe(status.paused)
  }
})
