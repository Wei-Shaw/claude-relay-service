import { readFileSync } from 'node:fs'
import { test } from '@playwright/test'
import { LOCALES } from '../src/i18n/locales.js'

const fixture = (screen) =>
  JSON.parse(readFileSync(new URL(`./fixtures/${screen}.json`, import.meta.url), 'utf8'))

/**
 * Serve every API call from e2e/fixtures/<screen>.json ({ api: { "/path": body } }); any other
 * same-origin request outside the app (/admin-next/) gets an empty success, external ones fail.
 */
export async function mockApi(page, screen) {
  const { api = {} } = fixture(screen)
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== 'localhost') return route.abort()
    if (url.pathname.startsWith('/admin-next/')) return route.fallback()
    return route.fulfill({ json: api[url.pathname] ?? { success: true, data: {} } })
  })
}

/**
 * Open a screen with its mocked API, the language saved as the user's choice (null: browser
 * language) and, when the fixture says so, an admin session.
 */
export async function openScreen(page, screen, locale = null) {
  const { path, auth } = fixture(screen)
  await mockApi(page, screen)
  await page.addInitScript(
    ([code, token]) => {
      if (!sessionStorage.getItem('e2e-init')) {
        sessionStorage.setItem('e2e-init', '1')
        if (code) localStorage.setItem('locale', code)
        if (token) localStorage.setItem('authToken', token)
      }
    },
    [locale, auth ? 'e2e-token' : null]
  )
  await page.goto(auth ? 'login' : path)
  if (auth) {
    // The router guard runs before the session is restored (App onMounted), so a fresh load of
    // an admin page lands on /login: navigate client-side once the app is up. vue-router listens
    // to popstate only after its first navigation, so wait for the login form, then (re)send the
    // popstate until the form is gone (pushState alone already changes the URL: not a signal)
    const form = page.locator('#app input[type="password"]')
    await form.waitFor()
    const target = `/admin-next/${path}`
    for (const attempt of [1, 2, 3]) {
      await page.evaluate((to) => {
        history.pushState({}, '', to)
        window.dispatchEvent(new PopStateEvent('popstate', { state: {} }))
      }, target)
      try {
        await form.waitFor({ state: 'detached', timeout: 4000 })
        break
      } catch (error) {
        if (attempt === 3) throw error
      }
    }
    await page.waitForURL((url) => url.pathname === target)
  }
}

/** One test per language (all seven by default): fn({ page, locale }) runs on the open screen */
export function forEachLocale(screen, fn, codes = LOCALES.map((l) => l.code)) {
  for (const locale of codes) {
    test(`${screen} [${locale}]`, async ({ page }) => {
      await openScreen(page, screen, locale)
      await fn({ page, locale })
    })
  }
}
