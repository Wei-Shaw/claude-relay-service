import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from './helpers.js'

const switcher = (page) =>
  page.getByRole('button', { name: /language|langue|sprache|语言|語言|言語|lingua/i })

test('sélecteur visible sur la connexion', async ({ page }) => {
  await openScreen(page, 'login', 'en')
  await expect(page.getByRole('button', { name: 'Select language' })).toBeVisible()
})

test('choisir Deutsch met <html lang="de">', async ({ page }) => {
  await openScreen(page, 'login', 'en')
  await page.getByRole('button', { name: 'Select language' }).click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await expect(page.getByRole('button', { name: 'Sprache wählen' })).toBeVisible()
})

test('le choix survit au rechargement', async ({ page }) => {
  await openScreen(page, 'login', 'en')
  await page.getByRole('button', { name: 'Select language' }).click()
  await page.getByRole('option', { name: 'Italiano' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
  await expect(page.getByRole('button', { name: 'Seleziona la lingua' })).toBeVisible()
})

test.describe('navigateur en japonais', () => {
  test.use({ locale: 'ja-JP' })

  test('navigateur en ja-JP ouvre en japonais', async ({ page }) => {
    await openScreen(page, 'login')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    await expect(page.getByRole('button', { name: '言語を選択' })).toBeVisible()
    // Detected, not chosen: nothing saved
    expect(await page.evaluate(() => localStorage.getItem('locale'))).toBeNull()
  })
})

test('change de langue sans rechargement', async ({ page }) => {
  await openScreen(page, 'dashboard', 'zh-CN')
  const header = page.locator('.glass-strong').first()
  await expect(header.getByRole('button', { name: '选择语言' })).toBeVisible()
  await expect(page).toHaveTitle('Claude Relay Service - 管理后台')
  await page.evaluate(() => (window.__noReload = true))
  await header.getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: 'Français' }).click()
  await expect(header.getByRole('button', { name: 'Choisir la langue' })).toContainText('Français')
  await expect(page).toHaveTitle('Claude Relay Service - Administration')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('clavier : flèches, Entrée, Échap', async ({ page }) => {
  await openScreen(page, 'login', 'fr')
  const button = page.getByRole('button', { name: 'Choisir la langue' })
  await button.focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('listbox')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(button).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown') // fr -> it
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
})

// Every language loads its texts: the switcher's own label is translated (no raw key)
forEachLocale('login', async ({ page, locale }) => {
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
  await expect(switcher(page)).not.toHaveAttribute('aria-label', /common\./)
})

// Screenshots for review (git-ignored), header and login, 360/1280 px, light/dark
for (const scheme of ['light', 'dark']) {
  for (const width of [360, 1280]) {
    test(`captures ${scheme} ${width}px`, async ({ page, context }) => {
      for (const p of [page, await context.newPage()]) {
        await p.setViewportSize({ width, height: 800 })
        await p.emulateMedia({ colorScheme: scheme })
      }
      const [login, admin] = context.pages()
      await openScreen(login, 'login', 'de')
      await expect(switcher(login)).toBeVisible()
      await login.screenshot({
        path: `e2e/__screenshots__/login-${scheme}-${width}.png`,
        animations: 'disabled'
      })
      await switcher(login).click()
      // Wait for the opening transition to end
      await expect(login.getByRole('listbox')).not.toHaveClass(/dropdown-enter/)
      await login.screenshot({
        path: `e2e/__screenshots__/login-menu-${scheme}-${width}.png`,
        animations: 'disabled'
      })

      await openScreen(admin, 'dashboard', 'de')
      const header = admin.locator('.glass-strong').first()
      await expect(switcher(header)).toBeVisible()
      await header.screenshot({
        path: `e2e/__screenshots__/header-${scheme}-${width}.png`,
        animations: 'disabled'
      })
    })
  }
}
