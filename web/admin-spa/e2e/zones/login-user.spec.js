import { expect, test } from '@playwright/test'
import { openScreen } from '../helpers.js'
import { LOCALES } from '../../src/i18n/locales.js'

// Zone login-user: admin login, user login, user dashboard (overview, API keys and their modals,
// usage), user management and its confirmations. Screenshots go to e2e/__screenshots__/login-user/
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/
const modal = (page) => page.locator('.modal-content')
const userModal = (page) => page.locator('.fixed.inset-0.z-50 > div')

// A signed-in user for the user dashboard (its guard reads these before calling /users/profile)
async function openUserScreen(page, screen, locale) {
  await page.addInitScript(() => {
    localStorage.setItem('userToken', 'e2e-user-token')
    localStorage.setItem('userData', JSON.stringify({ username: 'alice' }))
  })
  await openScreen(page, screen, locale)
}

// openScreen navigates client-side once the app is mounted, but vue-router only listens to
// popstate after its first navigation (to /login) ends: when that is still loading, the page stays
// on /login. Send the navigation again in that case.
async function openAdminScreen(page, screen, locale) {
  await openScreen(page, screen, locale)
  const list = page.locator('ul[role="list"]')
  await expect(list.or(page.locator('#username'))).toBeVisible()
  if (await list.isVisible()) return
  await page.evaluate(() => {
    history.pushState({}, '', '/admin-next/user-management')
    window.dispatchEvent(new PopStateEvent('popstate', { state: {} }))
  })
}

// Each screen: open() shows it, then visit(page, shot) walks its states and calls
// shot(name, locator) with the element to capture (null: the whole page)
const SCREENS = {
  'login-user-login': {
    open: (page, locale) => openScreen(page, 'login-user-login', locale),
    async visit(page, shot) {
      const card = page.locator('.glass-strong')
      await expect(card.locator('form')).toBeVisible()
      await shot('admin-login', card)
      await page.locator('#username').fill('admin')
      await page.locator('#password').fill('wrong')
      await page.locator('button[type="submit"]').click()
      await expect(card.locator('.fa-exclamation-triangle')).toBeVisible()
      await shot('admin-login-error', card)
    }
  },
  'login-user-user-login': {
    open: (page, locale) => openScreen(page, 'login-user-user-login', locale),
    async visit(page, shot) {
      await expect(page.locator('form')).toBeVisible()
      await shot('user-login', null)
      await page.locator('#username').fill('alice')
      await page.locator('#password').fill('wrong')
      await page.locator('button[type="submit"]').click()
      await expect(page.locator('.bg-red-50')).toBeVisible()
      await shot('user-login-error', null)
    }
  },
  'login-user-dashboard': {
    open: (page, locale) => openUserScreen(page, 'login-user-dashboard', locale),
    async visit(page, shot) {
      const tabs = page.locator('nav .space-x-4 button')
      await expect(page.locator('dd').filter({ hasText: 'alice@example.com' })).toBeVisible()
      await shot('user-overview', null)

      await tabs.nth(1).click()
      await expect(page.locator('li').filter({ hasText: 'Production' })).toBeVisible()
      await shot('user-keys', null)

      await page.locator('li').first().locator('button').first().click()
      await expect(userModal(page)).toBeVisible()
      await shot('user-key-view', userModal(page))
      await userModal(page).locator('button').last().click()
      await expect(userModal(page)).toHaveCount(0)

      // The create request answers with a new key (the fixture serves the list for GET)
      await page.route('**/users/api-keys', (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({ json: { success: true, apiKey: { key: 'cr_e2e_new_key_0123456789' } } })
          : route.fallback()
      )
      await page.locator('.sm\\:flex-none button').click()
      await expect(userModal(page)).toBeVisible()
      await shot('user-key-create', userModal(page))
      await page.locator('#name').fill('Test')
      await userModal(page).locator('button[type="submit"]').click()
      await expect(userModal(page).locator('code')).toBeVisible()
      await shot('user-key-created', userModal(page))
      await userModal(page).locator('.bg-green-600').click()
      await expect(userModal(page)).toHaveCount(0)

      await page.locator('li').first().locator('button.text-red-400').click()
      await expect(modal(page)).toBeVisible()
      await shot('user-key-delete', modal(page))
      await modal(page).locator('button').first().click()
      await expect(modal(page)).toHaveCount(0)

      await tabs.nth(2).click()
      await expect(page.locator('table')).toBeVisible()
      await shot('user-usage', null)
    }
  },
  'login-user-management': {
    open: (page, locale) => openAdminScreen(page, 'login-user-management', locale),
    async visit(page, shot) {
      const content = page.locator('.space-y-6').filter({ has: page.locator('ul[role="list"]') })
      await expect(content.locator('li').first()).toBeVisible()
      await shot('management', content.first())
      // Row buttons: usage stats, disable keys, enable/disable user, change role
      const actions = content.locator('li').first().locator('.space-x-2 > button')
      for (const [name, index] of [
        ['management-disable-user', 2],
        ['management-disable-keys', 1]
      ]) {
        await actions.nth(index).click()
        await expect(modal(page)).toBeVisible()
        await shot(name, modal(page))
        await modal(page).locator('button').first().click()
        await expect(modal(page)).toHaveCount(0)
      }
    }
  }
}

// zh-CN: the admin login is compared with the captures taken before conversion (must be
// identical); the user screens had an English source and are now in Chinese, read like de and ja;
// de and ja: the longest and the densest languages, read for overflow
for (const [screen, { open, visit }] of Object.entries(SCREENS)) {
  for (const locale of ['zh-CN', 'de', 'ja']) {
    for (const scheme of ['light', 'dark']) {
      for (const width of [360, 1280]) {
        test(`captures ${screen} ${locale} ${scheme} ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 })
          await page.emulateMedia({ colorScheme: scheme })
          await open(page, locale)
          await visit(page, (name, target) => {
            const options = {
              path: `e2e/__screenshots__/login-user/${name}-${locale}-${scheme}-${width}.png`,
              animations: 'disabled'
            }
            return target
              ? target.screenshot(options)
              : page.screenshot({ ...options, fullPage: true })
          })
        })
      }
    }
  }
}

// No raw key in the visible text of any state, in every language
for (const [screen, { open, visit }] of Object.entries(SCREENS)) {
  for (const { code } of LOCALES) {
    test(`${screen} [${code}]`, async ({ page }) => {
      await open(page, code)
      await visit(page, async () => {
        const text = await page.locator('body').innerText()
        expect(text.match(RAW_KEY)).toBeNull()
      })
    })
  }
}

test('login-user : change de langue sans rechargement', async ({ page }) => {
  await openUserScreen(page, 'login-user-dashboard', 'zh-CN')
  const nav = page.locator('nav')
  await expect(nav).toContainText('概览')
  await page.evaluate(() => (window.__noReload = true))
  await nav.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  await expect(nav).toContainText("Vue d'ensemble")
  await expect(nav).toContainText('Se déconnecter')
  await expect(page.locator('main')).toContainText('Informations du compte')
  await nav.locator('.space-x-4 button').nth(2).click()
  await expect(page.locator('main')).toContainText('Utilisation par modèle')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('gestion des utilisateurs : confirmation suit la langue', async ({ page }) => {
  await openAdminScreen(page, 'login-user-management', 'zh-CN')
  const header = page.locator('.glass-strong').first()
  await expect(page.locator('li').filter({ hasText: 'alice' })).toBeVisible()
  await page.evaluate(() => (window.__noReload = true))
  await header.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await expect(page.locator('h1').last()).toHaveText('Benutzerverwaltung')
  await page.locator('li').first().locator('.space-x-2 > button').nth(1).click()
  await expect(modal(page)).toContainText(
    'Möchten Sie alle 3 API-Schlüssel des Benutzers „alice“ deaktivieren?'
  )
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('login-user : code d’erreur du serveur traduit', async ({ page }) => {
  await openScreen(page, 'login-user-user-login', 'de')
  await page.route('**/users/login', (route) =>
    route.fulfill({
      status: 401,
      json: {
        error: 'Invalid credentials',
        message: '用户名或密码错误',
        code: 'INVALID_CREDENTIALS'
      }
    })
  )
  await page.locator('#username').fill('alice')
  await page.locator('#password').fill('wrong')
  await page.locator('button[type="submit"]').click()
  await expect(page.locator('.bg-red-50')).toHaveText('Benutzername oder Passwort ist falsch')
})
