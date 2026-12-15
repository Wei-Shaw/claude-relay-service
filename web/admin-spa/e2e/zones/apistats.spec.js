import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone apistats: the public statistics page (no sign-in). Two fixtures: apistats-empty (no key
// entered; error, quota tab without key, aggregated query) and apistats-stats (one key loaded from
// the URL; notice, statistics, test menu, card redemption and history).
// Screenshots go to e2e/__screenshots__/apistats/
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/
const NOW = new Date('2026-12-12T10:30:00Z')

test.use({ timezoneId: 'UTC' })

const tabs = (page) => page.locator('.tab-pill-button')
const quotaPanel = (page) => page.locator('.tab-content > .glass-strong')
const statsPanel = (page) => page.locator('.fade-in > .glass-strong')

// Each flow visits its states in order; shot(name, element) runs while a state is shown
const FLOWS = {
  'apistats-empty': async (page, shot) => {
    await shot('header', page.locator('.glass-strong').first())
    await shot('tabs', tabs(page).first().locator('..'))
    const input = page.locator('.api-input-wide-card')
    await shot('input', input)
    await input.locator('input').fill('short')
    await input.locator('.btn-query').click()
    await shot('error', page.locator('.fa-exclamation-triangle').locator('..'))
    await tabs(page).nth(1).click()
    await shot('quotaNoKey', quotaPanel(page))
    await tabs(page).first().click()
    await input.locator('.mode-switch-btn').nth(1).click()
    await input.locator('textarea').fill('cr_aaaaaaaaaaaa\ncr_bbbbbbbbbbbb')
    await shot('inputMulti', input)
    await input.locator('.btn-query').click()
    await expect(statsPanel(page)).toBeVisible()
    await shot('statsMulti', statsPanel(page))
  },
  'apistats-stats': async (page, shot) => {
    const notice = page.locator('.fixed.inset-0 > div')
    await shot('notice', notice)
    await notice.locator('button').click()
    await expect(notice).toHaveCount(0)
    await expect(statsPanel(page)).toBeVisible()
    await shot('stats', statsPanel(page))
    await page.locator('.test-btn').click()
    await shot('testMenu', page.locator('.test-btn + div'))
    await page.locator('.test-btn').click()
    await tabs(page).nth(1).click()
    await shot('redeem', quotaPanel(page))
    await quotaPanel(page).locator('input').fill('CARD-1234')
    await quotaPanel(page).locator('button.w-full').click()
    await expect(quotaPanel(page).locator('.fa-check-circle').first()).toBeVisible()
    await shot('redeemResult', quotaPanel(page))
    await quotaPanel(page).locator('button').nth(1).click()
    await expect(quotaPanel(page).locator('.space-y-3 > div')).toHaveCount(3)
    await shot('history', quotaPanel(page))
  }
}

async function open(page, screen, locale) {
  await page.clock.setFixedTime(NOW)
  await openScreen(page, screen, locale)
  await expect(tabs(page).first()).toBeVisible()
}

for (const screen of Object.keys(FLOWS)) {
  // zh-CN: compared by hand with the same captures taken before conversion (must be identical);
  // de and ja: the longest and the densest languages, read for overflow
  for (const locale of ['zh-CN', 'de', 'ja']) {
    for (const scheme of ['light', 'dark']) {
      for (const width of [360, 1280]) {
        test(`captures ${screen} ${locale} ${scheme} ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 })
          await page.emulateMedia({ colorScheme: scheme })
          await open(page, screen, locale)
          // The redemption toast would cover part of the panel at 360 px
          await page.addStyleTag({ content: '#toast-container { display: none !important }' })
          await FLOWS[screen](page, async (name, target) => {
            await expect(target).toBeVisible()
            await target.screenshot({
              path: `e2e/__screenshots__/apistats/${screen}-${name}-${locale}-${scheme}-${width}.png`,
              animations: 'disabled'
            })
          })
        })
      }
    }
  }

  // No raw key in the visible text of any state, in every language
  forEachLocale(screen, async ({ page }) => {
    await expect(tabs(page).first()).toBeVisible()
    await FLOWS[screen](page, async (name, target) => {
      await expect(target).toBeVisible()
      const text = await page.locator('body').innerText()
      expect(text.match(RAW_KEY), name).toBeNull()
    })
  })
}

test('apistats : change de langue sans rechargement', async ({ page }) => {
  await open(page, 'apistats-stats', 'zh-CN')
  await page.locator('.fixed.inset-0 > div button').click()
  await expect(statsPanel(page)).toContainText('使用统计概览')
  await page.evaluate(() => (window.__noReload = true))
  await page.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  await expect(tabs(page).first()).toContainText('Statistiques')
  await expect(statsPanel(page)).toContainText("Aperçu de l'utilisation")
  await expect(statsPanel(page)).toContainText('Limite de coût quotidienne')
  await expect(statsPanel(page)).toContainText('Débit limité · encore 2\u00a0h 15\u00a0min environ')
  await expect(statsPanel(page)).toContainText('Réinitialisation chaque lundi à 09:00 (UTC+8)')
  await expect(statsPanel(page)).toContainText('Utilisation par modèle')
  await expect(page.locator('.api-input-wide-card')).toContainText("Saisissez votre clé d'API")
  await tabs(page).nth(1).click()
  await expect(quotaPanel(page)).toContainText("Clé d'API actuelle : Team frontend")
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

// An unparsable date shows what the code showed before i18n ("Invalid Date"), without an error
test('apistats : dates invalides', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page, 'apistats-invalid-dates', 'fr')
  await expect(statsPanel(page)).toContainText('Invalid Date')
  await tabs(page).nth(1).click()
  await quotaPanel(page).locator('button').nth(1).click()
  await expect(quotaPanel(page).locator('.space-y-3 > div')).toContainText('Invalid Date')
  expect(errors).toEqual([])
})

// A redemption refused with a known code shows the translated text, not the server's Chinese
test('apistats : erreur d’échange traduite', async ({ page }) => {
  await open(page, 'apistats-stats', 'de')
  await page.route('**/apiStats/api/redeem-card', (route) =>
    route.fulfill({
      status: 400,
      json: { success: false, error: '卡号不存在', code: 'STATS_CARD_NOT_FOUND' }
    })
  )
  await page.locator('.fixed.inset-0 > div button').click()
  await tabs(page).nth(1).click()
  await quotaPanel(page).locator('input').fill('CARD-0000')
  await quotaPanel(page).locator('button.w-full').click()
  await expect(quotaPanel(page).getByText('Kartennummer nicht gefunden')).toBeVisible()
  await expect(page.getByText('卡号不存在')).toHaveCount(0)
})
