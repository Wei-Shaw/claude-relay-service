import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone utils: the shared messages of utils/tools.js, shown through copyText on the public stats
// page (apistats-stats fixture: copying the key name). The clipboard is made to fail, so the toast
// shows common.utils.copyFailed. formatNumber / formatRelativeTime / formatDateTime are covered by
// src/utils/__tests__/tools.test.js. Screenshots go to e2e/__screenshots__/utils/
const SCREEN = 'apistats-stats'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/
const message = (locale, key) =>
  JSON.parse(
    readFileSync(new URL(`../../src/i18n/locales/${locale}/common.utils.json`, import.meta.url))
  )[key]

const toast = (page) => page.locator('#toast-container .toast-error').last()

async function failCopy(page) {
  const notice = page.locator('.fixed.inset-0 > div')
  await notice.locator('button').click()
  await expect(notice).toHaveCount(0)
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) }
    })
  )
  await page.locator('.info-item.cursor-pointer').first().click()
  await expect(toast(page)).toBeVisible()
}

// zh-CN: compared by hand with the same capture taken before conversion (must be identical);
// de and ja: read for overflow
for (const locale of ['zh-CN', 'de', 'ja']) {
  for (const scheme of ['light', 'dark']) {
    for (const width of [360, 1280]) {
      test(`utils captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: scheme })
        await openScreen(page, SCREEN, locale)
        await failCopy(page)
        // Wait for the slide-in to end
        await expect(toast(page)).toHaveAttribute('style', /translateX\(0(px)?\)/)
        await toast(page).screenshot({
          path: `e2e/__screenshots__/utils/copyFailed-${locale}-${scheme}-${width}.png`,
          animations: 'disabled'
        })
      })
    }
  }
}

// The toast says copyFailed in the page's language: no raw key, no Chinese outside zh
forEachLocale(SCREEN, async ({ page, locale }) => {
  await failCopy(page)
  const text = (await toast(page).innerText()).trim()
  expect(text).toBe(message(locale, 'copyFailed'))
  expect(text).not.toMatch(RAW_KEY)
  if (!['zh-CN', 'zh-TW', 'ja'].includes(locale)) expect(text).not.toMatch(/\p{Script=Han}/u)
})

test('utils change de langue sans rechargement', async ({ page }) => {
  await openScreen(page, SCREEN, 'zh-CN')
  await failCopy(page)
  await expect(toast(page)).toHaveText('复制失败')
  await page.evaluate(() => (window.__noReload = true))
  await page.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await page.locator('.info-item.cursor-pointer').first().click()
  await expect(toast(page)).toHaveText('Échec de la copie')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})
