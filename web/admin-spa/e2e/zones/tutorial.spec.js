import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone tutorial: TutorialView as shown on the public stats page (/api-stats, third tab), for
// every system × tool pair, troubleshooting entries unfolded. Screenshots go to
// e2e/__screenshots__/tutorial/
const SCREEN = 'tutorial'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/
const SYSTEMS = ['windows', 'macos', 'linux']
const TOOLS = ['claude-code', 'codex', 'gemini-cli', 'droid-cli']

const tutorial = (page) => page.locator('.tab-content .card')
const buttonRow = (page, row) => tutorial(page).locator(':scope > div').nth(row).locator('button')

async function openTutorial(page, locale) {
  await openScreen(page, SCREEN, locale)
  await page.locator('.tab-pill-button').nth(2).click()
  await expect(tutorial(page)).toBeVisible()
}

// Visit every system × tool pair; visit(name, element) runs while the pair is shown
async function eachState(page, visit) {
  for (const [s, system] of SYSTEMS.entries()) {
    await buttonRow(page, 1).nth(s).click()
    for (const [k, tool] of TOOLS.entries()) {
      await buttonRow(page, 2).nth(k).click()
      await page.evaluate(() =>
        document.querySelectorAll('details').forEach((d) => (d.open = true))
      )
      await visit(`${tool}-${system}`, tutorial(page))
    }
  }
}

async function capture(page, locale, scheme, width) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme })
  await openTutorial(page, locale)
  await eachState(page, (name, target) =>
    target.screenshot({
      path: `e2e/__screenshots__/tutorial/${name}-${locale}-${scheme}-${width}.png`,
      animations: 'disabled'
    })
  )
}

// zh-CN: compared by hand with the same captures taken before conversion (must be identical);
// de and ja: the longest and the densest languages, read for overflow
for (const locale of ['zh-CN', 'de', 'ja']) {
  for (const scheme of ['light', 'dark']) {
    for (const width of [360, 1280]) {
      test(`tutorial captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
        await capture(page, locale, scheme, width)
      })
    }
  }
}

// No raw key in the prose and no Chinese left (code included) in the visible text of any pair, in every language
forEachLocale(SCREEN, async ({ page, locale }) => {
  await page.locator('.tab-pill-button').nth(2).click()
  await eachState(page, async (name, target) => {
    const text = await target.innerText()
    // Commands and paths (code blocks, <code>) hold real host names such as raw.githubusercontent.com
    const prose = await target.evaluate((el) => {
      const copy = el.cloneNode(true)
      copy.querySelectorAll('code, .font-mono').forEach((n) => n.remove())
      return copy.textContent
    })
    expect(prose.match(RAW_KEY), name).toBeNull()
    if (!locale.startsWith('zh') && locale !== 'ja')
      expect(text, name).not.toMatch(/\p{Script=Han}/u)
  })
})

test('tutorial : change de langue sans rechargement', async ({ page }) => {
  await openTutorial(page, 'zh-CN')
  await buttonRow(page, 2).nth(3).click()
  await expect(tutorial(page)).toContainText('Droid CLI 使用教程')
  await expect(tutorial(page)).toContainText('"api_key": "你的API密钥"')
  await page.evaluate(() => (window.__noReload = true))
  await page.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  await expect(tutorial(page)).toContainText('Tutoriel Droid CLI')
  await expect(tutorial(page)).toContainText("Installer l'environnement Node.js")
  await expect(tutorial(page)).toContainText(`"api_key": "votre clé d'API"`)
  await buttonRow(page, 2).nth(0).click()
  await expect(tutorial(page)).toContainText('Tutoriel Claude Code')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})
