import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zones common and layout: header, tab bar, user menu, account modal, sign-out confirmation
// (ConfirmModal), color scheme menu. Screenshots go to e2e/__screenshots__/common-layout/
const SCREEN = 'common-layout-dashboard'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/

const header = (page) => page.locator('.glass-strong').first()
const tabBar = (page) => page.locator('.glass-strong').nth(1).locator('> div').first()

const menuButton = (page) => page.locator('.user-menu-button')
const colorButton = (page) => page.locator('.color-scheme-button-lg')

// Each state: open() from the dashboard returns the element to capture, close() goes back
const STATES = {
  header: { open: async (page) => header(page), close: async () => {} },
  tabs: { open: async (page) => tabBar(page), close: async () => {} },
  menu: {
    open: async (page) => {
      await menuButton(page).click()
      return page.locator('.user-menu-dropdown')
    },
    close: async (page) => menuButton(page).click()
  },
  account: {
    open: async (page) => {
      await menuButton(page).click()
      await page.locator('.user-menu-dropdown button').first().click()
      return page.locator('.modal-content')
    },
    close: async (page) => page.locator('.modal-content button[type="button"]').last().click()
  },
  logout: {
    open: async (page) => {
      await menuButton(page).click()
      await page.locator('.user-menu-dropdown button').last().click()
      return page.locator('.modal-content')
    },
    close: async (page) => page.locator('.modal-content button').first().click()
  },
  colors: {
    open: async (page) => {
      await colorButton(page).click()
      const menu = page.locator('.color-menu')
      await expect(menu).not.toHaveClass(/dropdown-enter/)
      return menu
    },
    close: async (page) => {
      await colorButton(page).click()
      await expect(page.locator('.color-menu')).toHaveCount(0)
    }
  }
}

// Open the dashboard once the version check has answered (update badge shown)
async function openDashboard(page, locale) {
  await openScreen(page, SCREEN, locale)
  await expect(header(page).locator('a[target="_blank"]')).toBeVisible()
}

// Visit every state in turn; visit(name, element) runs while the state is open
async function eachState(page, visit) {
  for (const [name, { open, close }] of Object.entries(STATES)) {
    const target = await open(page)
    await expect(target).toBeVisible()
    await visit(name, target)
    await close(page)
    await expect(page.locator('.modal-content, .user-menu-dropdown')).toHaveCount(0)
  }
}

async function capture(page, locale, scheme, width) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme })
  await openDashboard(page, locale)
  await eachState(page, (name, target) =>
    target.screenshot({
      path: `e2e/__screenshots__/common-layout/${name}-${locale}-${scheme}-${width}.png`,
      animations: 'disabled'
    })
  )
}

// zh-CN: compared by hand with the same captures taken before conversion (must be identical);
// de and ja: the longest and the densest languages, read for overflow
for (const locale of ['zh-CN', 'de', 'ja']) {
  for (const scheme of ['light', 'dark']) {
    for (const width of [360, 1280]) {
      test(`captures ${locale} ${scheme} ${width}px`, async ({ page }) => {
        await capture(page, locale, scheme, width)
      })
    }
  }
}

// No raw key in the visible text of any state, in every language
forEachLocale(SCREEN, async ({ page, locale }) => {
  await openDashboard(page, locale)
  await eachState(page, async () => {
    const text = await page.locator('body').innerText()
    expect(text.match(RAW_KEY)).toBeNull()
  })
})

test('common/layout : change de langue sans rechargement', async ({ page }) => {
  await openDashboard(page, 'zh-CN')
  await expect(tabBar(page)).toContainText('仪表板')
  await page.evaluate(() => (window.__noReload = true))
  await header(page).getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  await expect(tabBar(page)).toContainText('Tableau de bord')
  await expect(tabBar(page)).toContainText('Paramètres')
  await expect(header(page)).toContainText('Administration')
  await page.locator('.user-menu-button').click()
  await expect(page.locator('.user-menu-dropdown')).toContainText('Se déconnecter')
  await page.locator('.color-scheme-button-lg').click()
  await expect(page.locator('.color-menu')).toContainText('Céladon')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('compte : mots de passe différents, message traduit', async ({ page }) => {
  await openDashboard(page, 'de')
  await page.locator('.user-menu-button').click()
  await page.locator('.user-menu-dropdown button').first().click()
  const inputs = page.locator('.modal-content input[type="password"]')
  await inputs.nth(0).fill('old-password')
  await inputs.nth(1).fill('new-password-1')
  await inputs.nth(2).fill('new-password-2')
  await page.locator('.modal-content button[type="submit"]').click()
  await expect(page.locator('#toast-container')).toContainText(
    'Die Passwörter stimmen nicht überein'
  )
})
