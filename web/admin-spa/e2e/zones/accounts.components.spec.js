import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone accounts.components: the modals and blocks of components/accounts (except AccountForm),
// opened from the accounts page. Selectors use icons and classes only, so that they work in every
// language. Screenshots go to e2e/__screenshots__/accounts.components/
const SCREEN = 'accounts.components'
const DIR = 'e2e/__screenshots__/accounts.components'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/

// The page is opened at 1280 px (desktop table); each modal is captured at the test width
async function openAccounts(page, locale) {
  await page.clock.install({ time: new Date('2026-12-12T10:00:00+08:00') })
  await page.clock.resume()
  await page.setViewportSize({ width: 1280, height: 1000 })
  await openScreen(page, SCREEN, locale)
  await expect(page.locator('tr', { hasText: 'claude-1' })).toBeVisible()
}

const row = (page, id) => page.locator('tr', { hasText: id })

async function rowMenu(page, id, icon) {
  await row(page, id).locator('button:has(i.fa-ellipsis-v)').click()
  await page.locator(`.z-\\[9999\\] button:has(i.${icon})`).click()
}

// Element capture at the given width (the page goes back to 1280 px afterwards)
async function shot(page, locator, name, width) {
  await page.setViewportSize({ width, height: 1000 })
  await page.waitForTimeout(400)
  await locator.screenshot({ path: `${DIR}/${name}.png`, animations: 'disabled' })
  await page.setViewportSize({ width: 1280, height: 1000 })
}

// Back to the first step of the create form, then choose a platform group and go on to OAuth
async function oauthStep(page, platform) {
  await page.locator(`div.cursor-pointer.border-2:has(h4:text-is("${platform}"))`).click()
  await page.locator('input[value="oauth"]').check()
  await page.locator('input[required][type="text"]').first().fill('e2e')
  await page.locator('button.btn.btn-primary.flex-1').first().click()
}

const oauthRoot = (page) =>
  page.locator('button.rounded-xl.bg-gray-100.flex-1').locator('xpath=ancestor::div[2]')

async function captureAll(page, tag, width) {
  // Balance cells of the table (desktop only)
  if (width === 1280) {
    for (const id of ['claude-1', 'ccr-1', 'droid-1']) {
      await shot(
        page,
        row(page, id).locator('div.min-w-\\[200px\\]'),
        `balance-${id}-${tag}`,
        width
      )
    }
  }

  // Group management, its create and edit forms, the delete confirmation
  await page.locator('button:has(i.fa-layer-group)').first().click()
  const groups = page.locator('.modal-content:has(.fa-layer-group)').first()
  await expect(groups.getByText('Team A')).toBeVisible()
  await shot(page, groups, `groups-${tag}`, width)
  await groups.locator('button.btn-primary:has(i.fa-plus)').click()
  const subForm = page.locator('.modal-content.max-w-lg')
  await shot(page, subForm, `groups-create-${tag}`, width)
  await subForm.locator('button.btn-secondary').click()
  await groups.locator('button:has(i.fa-edit)').first().click()
  await shot(page, subForm, `groups-edit-${tag}`, width)
  await subForm.locator('button.btn-secondary').click()
  await groups.locator('button:has(i.fa-trash)').nth(1).click()
  const confirm = page.locator('.modal-content.max-w-md')
  await shot(page, confirm, `groups-delete-${tag}`, width)
  await confirm.locator('button').first().click()
  await groups.locator('button:has(i.fa-times)').first().click()

  // Usage details (chart included)
  await rowMenu(page, 'claude-1', 'fa-chart-line')
  const usage = page.locator('div.max-w-6xl')
  await expect(usage.locator('canvas')).toBeVisible()
  await page.waitForTimeout(800)
  await shot(page, usage, `usage-${tag}`, width)
  await usage.locator('button:has(i.fa-times)').click()

  // Error history, first item expanded
  await rowMenu(page, 'claude-1', 'fa-exclamation-triangle')
  const errors = page.locator('div.max-w-3xl')
  await errors.locator('button.text-blue-500').first().click()
  await shot(page, errors, `errors-${tag}`, width)
  await errors.locator('button:has(i.fa-times)').click()

  // Scheduled test
  await rowMenu(page, 'claude-1', 'fa-clock')
  const scheduled = page.locator('div.max-w-lg.rounded-2xl')
  await expect(scheduled.locator('.fa-check-circle')).toBeVisible()
  await shot(page, scheduled, `scheduled-${tag}`, width)
  await scheduled.locator('button:has(i.fa-times)').click()

  // Expiry, with the 30-day option chosen (preview shown)
  await row(page, 'claude-1').locator('span.cursor-pointer[style*="13px"]').click()
  const expiry = page.locator('.modal-content:has(.fa-hourglass-half)')
  await expiry.locator('.grid-cols-3 button').nth(1).click()
  await shot(page, expiry, `expiry-${tag}`, width)
  await expiry.locator('button:has(i.fa-times)').click()

  // Balance script, after a test run, both outputs open
  await row(page, 'claude-1').locator('button.hover\\:underline').click()
  const script = page.locator('.el-dialog.balance-script-dialog')
  await script.locator('.el-dialog__footer button').first().click()
  await script.locator('summary').first().click()
  await shot(page, script, `script-${tag}`, width)
  await script.locator('.el-dialog__headerbtn').click()
  await expect(script).toBeHidden()

  // CCR form (edit), with its proxy block
  await row(page, 'ccr-1').locator('button:has(i.fa-edit)').click()
  const ccr = page.locator('.modal-content.max-w-2xl')
  await expect(ccr.locator('#proxyAuth')).toBeChecked()
  await shot(page, ccr, `ccr-${tag}`, width)
  await ccr.locator('button:has(i.fa-times)').first().click()

  // Claude form (edit): temporary cooldown fields
  await row(page, 'claude-1').locator('button:has(i.fa-edit)').click()
  const form = page.locator('.modal-content').first()
  await shot(page, page.locator('div.border-amber-200\\/60'), `temp-${tag}`, width)
  await form.locator('button:has(i.fa-times)').first().click()

  // Droid form (edit): API key management
  await row(page, 'droid-1').locator('button:has(i.fa-edit)').click()
  await page.locator('button:has(i.fa-list-ul)').click()
  const keys = page.locator('.z-\\[60\\] .modal-content')
  await expect(keys.locator('.font-mono').first()).toBeVisible()
  await shot(page, keys, `apikeys-${tag}`, width)
  await keys.locator('button:has(i.fa-times)').click()
  await page.locator('.modal-content').first().locator('button:has(i.fa-times)').first().click()

  // Create form: proxy block with a parse error, then the OAuth step of four platforms
  await page.locator('button.from-green-500:has(i.fa-plus)').click()
  await page.locator('input[type="checkbox"].h-4.w-4').first().check()
  await page.locator('#proxyAuth').check()
  const quick = page.locator('input.pr-10[type="text"]')
  await quick.fill('not a proxy')
  await quick.press('Enter')
  const proxy = page
    .locator('#proxyAuth')
    .locator('xpath=ancestor::div[contains(@class,"space-y-4")][3]')
  await shot(page, proxy, `proxy-${tag}`, width)

  await oauthStep(page, 'Claude')
  await page.locator('button.btn-primary:has(i.fa-link)').click()
  await expect(page.locator('input[readonly]')).toBeVisible()
  await shot(page, oauthRoot(page), `oauth-claude-${tag}`, width)
  await page.locator('input[value="cookie"]').check()
  await page.locator('button:has(i.fa-question-circle)').click()
  await page.locator('textarea').first().fill('sk-ant-sid01-aaa\nsk-ant-sid01-bbb')
  await shot(page, oauthRoot(page), `oauth-cookie-${tag}`, width)
  await page.locator('button.rounded-xl.bg-gray-100.flex-1').click()

  await oauthStep(page, 'OpenAI')
  await shot(page, oauthRoot(page), `oauth-openai-${tag}`, width)
  await page.locator('button.rounded-xl.bg-gray-100.flex-1').click()

  await oauthStep(page, 'Droid')
  await page.locator('button.btn-primary:has(i.fa-link)').click()
  await expect(page.getByText('ABCD-1234')).toBeVisible()
  await shot(page, oauthRoot(page), `oauth-droid-${tag}`, width)
  await page.locator('button.rounded-xl.bg-gray-100.flex-1').click()

  await oauthStep(page, 'Gemini')
  await page.locator('.modal-content.max-w-md .flex.gap-3 > button').nth(1).click()
  await shot(page, oauthRoot(page), `oauth-gemini-${tag}`, width)
}

// zh-CN: compared with the same captures taken before conversion (must be identical);
// de and ja: the longest and the densest languages; fr, it, en: narrow screens only
const MATRIX = [
  ...['zh-CN', 'de', 'ja'].flatMap((l) =>
    ['light', 'dark'].flatMap((s) => [360, 1280].map((w) => [l, s, w]))
  ),
  ...['fr', 'it', 'en'].map((l) => [l, 'light', 360])
]

for (const [locale, scheme, width] of MATRIX) {
  test(`accounts.components captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
    test.setTimeout(120000)
    await page.emulateMedia({ colorScheme: scheme })
    await openAccounts(page, locale)
    await captureAll(page, `${locale}-${scheme}-${width}`, width)
  })
}

// No raw key in the visible text of the group modal and the usage details, in every language
forEachLocale(SCREEN, async ({ page }) => {
  await expect(row(page, 'claude-1')).toBeVisible()
  await page.locator('button:has(i.fa-layer-group)').first().click()
  await expect(page.getByText('Team A')).toBeVisible()
  expect((await page.locator('body').innerText()).match(RAW_KEY)).toBeNull()
  await page.locator('.modal-content button:has(i.fa-times)').first().click()
  await rowMenu(page, 'claude-1', 'fa-chart-line')
  await expect(page.locator('div.max-w-6xl canvas')).toBeVisible()
  expect((await page.locator('body').innerText()).match(RAW_KEY)).toBeNull()
})

test('accounts.components : change de langue sans rechargement', async ({ page }) => {
  await openAccounts(page, 'zh-CN')
  const balance = row(page, 'claude-1').locator('div.min-w-\\[200px\\]')
  await expect(balance).toContainText('今日成本 $1.23')
  await expect(balance).toContainText('缓存至: ')
  // The scheduled test modal stays open during the switch: its presets are a computed
  await rowMenu(page, 'claude-1', 'fa-clock')
  const scheduled = page.locator('div.max-w-lg.rounded-2xl')
  await expect(scheduled).toContainText('每6小时')
  await expect(scheduled).toContainText('每天 8:00')
  await page.evaluate(() => (window.__noReload = true))
  // The modal overlay covers the header: dispatch the clicks instead of clicking at a position
  await page
    .locator('.glass-strong')
    .first()
    .getByRole('button', { name: '选择语言' })
    .dispatchEvent('click')
  await page.getByRole('option', { name: 'Français' }).dispatchEvent('click')
  await expect(scheduled).toContainText('Toutes les 6\u00a0h')
  await expect(scheduled).toContainText('Chaque jour 8:00')
  await expect(scheduled).toContainText('test programmé')
  await scheduled.locator('button:has(i.fa-times)').click()
  // Texts computed in the components (balance, source badge), then a modal opened afterwards
  await expect(balance).toContainText('Coût du jour $1.23')
  await expect(balance).toContainText("En cache jusqu'à")
  await expect(balance).toContainText('Cache')
  await page.locator('button:has(i.fa-layer-group)').first().click()
  const groups = page.locator('.modal-content:has(.fa-layer-group)').first()
  await expect(groups).toContainText('Groupes de comptes')
  await expect(groups.getByRole('button', { name: /^Tous/ })).toBeVisible()
  await expect(groups).toContainText('2 membres')
  await groups.locator('button:has(i.fa-times)').first().click()
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

// Grok quota card: the window unit is translated (it was the raw English word)
test('accounts.components : unité du quota Grok traduite', async ({ page }) => {
  await openAccounts(page, 'fr')
  await rowMenu(page, 'grok-1', 'fa-chart-line')
  const usage = page.locator('div.max-w-6xl')
  await expect(usage).toContainText('12\u00a0% utilisé (requêtes)')
  await expect(usage).toContainText('12\u00a0% utilisé (jetons)')
  await expect(usage).not.toContainText('requests')
})
