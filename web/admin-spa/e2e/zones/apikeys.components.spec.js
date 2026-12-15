import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone apikeys.components: the modals of the API keys screen (create, created key, bulk created
// keys, edit, bulk edit, renew, expiry, usage details, tags) and the request detail of the usage
// records screen. They open from ApiKeysView and ApiKeyUsageRecordsView (zone B8, not converted
// yet): the triggers are found by their icons, not by their text.
// Screenshots go to e2e/__screenshots__/apikeys.components/
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/
const NOW = new Date('2026-12-12T10:30:00Z')
const LIST = 'apikeys.components-list'
const RECORDS = 'apikeys.components-records'

test.use({ timezoneId: 'UTC' })
test.setTimeout(120000)

const modal = (page) => page.locator('.modal-content:visible').last()
const visibleButton = (page, icon) => page.locator(`button:visible:has(i.${icon})`).first()
const closeX = (page) => modal(page).locator('button:has(i.fa-times)').first()

// Row action of the key in row `row`: a menu (⋮) on desktop, a button on the mobile cards
async function rowAction(page, icon, row) {
  const menus = page.locator('button:visible:has(i.fa-ellipsis-v)')
  if ((await menus.count()) > 0) {
    await menus.nth(row).click()
    await page.locator(`.fixed button:visible:has(i.${icon})`).last().click()
  } else {
    await visibleButton(page, icon).click()
  }
}

// Created keys returned by the mocked POST /admin/api-keys and /admin/api-keys/batch
const CREATED = { id: 'key-9', name: 'new-key', apiKey: 'cr_0123456789abcdef0123456789abcdef' }
const BATCH = [1, 2, 3].map((i) => ({
  id: `key-b${i}`,
  name: `bulk_${i}`,
  apiKey: `cr_${String(i).repeat(32)}`,
  permissions: 'all',
  expiresAt: '2027-01-11T10:30:00.000Z'
}))

async function mockWrites(page) {
  await page.route('**/admin/api-keys', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ json: { success: true, data: CREATED } })
      : route.fallback()
  )
  await page.route('**/admin/api-keys/batch', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ json: { success: true, data: BATCH } })
      : route.fallback()
  )
}

// Each flow visits its states in order; shot(name, element) runs while a state is shown
const FLOWS = {
  [LIST]: async (page, shot) => {
    // Create: single, bulk, then every optional section open
    await visibleButton(page, 'fa-plus').click()
    await shot('create', modal(page))
    await modal(page).locator('input[value="batch"]').check()
    await modal(page).locator('#enableServiceRates').check()
    await modal(page).locator('input[value="activation"]').check()
    await modal(page).locator('#enableModelRestriction').check()
    await modal(page).locator('#enableClientRestriction').check()
    await shot('createOptions', modal(page))
    await closeX(page).click()

    // Created key, then the confirmation of a direct close
    await visibleButton(page, 'fa-plus').click()
    await modal(page).locator('input[type="text"]').first().fill('new-key')
    await modal(page).locator('button[type="submit"]').click()
    await expect(modal(page).locator('.font-mono')).toBeVisible()
    await shot('newKey', modal(page))
    await closeX(page).click()
    await shot('newKeyConfirm', modal(page))
    await modal(page).locator('button').last().click()

    // Bulk created keys, preview open
    await visibleButton(page, 'fa-plus').click()
    await modal(page).locator('input[value="batch"]').check()
    await modal(page).locator('input[type="number"]').first().fill('3')
    await modal(page).locator('input[type="text"]').first().fill('bulk')
    await modal(page).locator('button[type="submit"]').click()
    await expect(modal(page).locator('.fa-layer-group')).toBeVisible()
    await modal(page).locator('button:has(i.fa-eye)').click()
    await shot('batchCreated', modal(page))
    await closeX(page).click()
    await modal(page).locator('button').last().click()

    // Edit, with a payload rule
    await rowAction(page, 'fa-edit', 0)
    await expect(modal(page).locator('select')).not.toHaveCount(0)
    await modal(page).locator('input.text-emerald-600').nth(1).check()
    await modal(page).locator('button.bg-emerald-500').click()
    await shot('edit', modal(page))
    await closeX(page).click()

    // Renew (the second key expires in 3 days)
    await rowAction(page, 'fa-clock', 1)
    await shot('renew', modal(page))
    await modal(page).locator('select').selectOption('custom')
    await modal(page).locator('button').first().click()

    // Expiry of the first key (never expires)
    // Desktop: the "never expires" label; mobile cards: the pencil button next to the date
    const expiryTrigger = page.locator(
      'span:visible:has(> i.fa-infinity), button.h-5.w-5:visible:has(svg)'
    )
    await expiryTrigger.first().click()
    await shot('expiry', modal(page))
    await modal(page).locator('button.rounded-lg').nth(2).click()
    await shot('expiryChanged', modal(page))
    await closeX(page).click()

    // Usage details
    await visibleButton(page, 'fa-chart-line').click()
    await shot('usage', modal(page))
    await modal(page).locator('button.btn-secondary').click()

    // Tags, rename, delete confirmation
    const panel = () => page.locator('.fixed.inset-0 > .w-full.rounded-2xl:visible').last()
    await visibleButton(page, 'fa-tags').click()
    await expect(panel().locator('.fa-tag').first()).toBeVisible()
    await shot('tags', panel())
    await panel().locator('button:has(i.fa-edit)').first().click()
    await expect(panel().locator('input')).toBeVisible()
    await shot('tagRename', panel())
    await panel().locator('button').first().click()
    await panel().locator('button:has(i.fa-trash)').first().click()
    await shot('tagDelete', modal(page))
    await modal(page).locator('button').first().click()
    await panel().locator('button:has(i.fa-times)').click()

    // Bulk edit of every key
    await visibleButton(page, 'fa-check-square').click()
    await page.locator('input[type="checkbox"]:visible').first().check()
    await visibleButton(page, 'fa-edit').click()
    await shot('batchEdit', modal(page))
    await closeX(page).click()
  },
  [RECORDS]: async (page, shot) => {
    await page.locator('button.el-button--small:visible').first().click()
    await shot('record', page.locator('.record-detail-modal'))
  }
}

async function open(page, screen, locale) {
  await page.clock.setFixedTime(NOW)
  await openScreen(page, screen, locale)
  await mockWrites(page)
  await expect(page.locator('text=team-key-1 >> visible=true').first()).toBeVisible()
}

for (const screen of [LIST, RECORDS]) {
  // zh-CN: compared with the same captures taken before conversion (must be identical);
  // de and ja: the longest and the densest languages; fr, it, en: read for overflow
  for (const locale of ['zh-CN', 'de', 'ja', 'fr', 'it', 'en']) {
    const schemes = ['zh-CN', 'de', 'ja'].includes(locale) ? ['light', 'dark'] : ['light']
    for (const scheme of schemes) {
      for (const width of [360, 1280]) {
        test(`captures ${screen} ${locale} ${scheme} ${width}px`, async ({ page }) => {
          // Tall window: the long forms fit in the modal without scrolling
          await page.setViewportSize({ width, height: 3200 })
          await page.emulateMedia({ colorScheme: scheme })
          await open(page, screen, locale)
          await page.addStyleTag({ content: '#toast-container { display: none !important }' })
          await FLOWS[screen](page, async (name, target) => {
            await expect(target).toBeVisible()
            // Let the modal transitions and the page behind it settle: identical captures
            await target.evaluate((el) =>
              el.querySelectorAll('.modal-scroll-content').forEach((box) => (box.scrollTop = 0))
            )
            await page.waitForTimeout(400)
            const file = `e2e/__screenshots__/apikeys.components/${name}-${locale}-${scheme}-${width}`
            // Visible text and placeholders, compared with the captures taken before conversion
            const texts = await target.evaluate((el) =>
              [
                el.innerText,
                ...[...el.querySelectorAll('[placeholder]')].map((i) => i.placeholder)
              ].join('\n')
            )
            mkdirSync('e2e/__screenshots__/apikeys.components', { recursive: true })
            writeFileSync(`${file}.txt`, texts)
            await target.screenshot({
              path: `${file}.png`,
              animations: 'disabled'
            })
          })
        })
      }
    }
  }

  // No raw key in the visible text of any state, in every language
  forEachLocale(screen, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 3200 })
    await mockWrites(page)
    await expect(page.locator('text=team-key-1 >> visible=true').first()).toBeVisible()
    await FLOWS[screen](page, async (name, target) => {
      await expect(target).toBeVisible()
      const text = await page.locator('body').innerText()
      expect(text.match(RAW_KEY), name).toBeNull()
    })
  })
}

test('apikeys.components : change de langue sans rechargement', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 3200 })
  await open(page, LIST, 'zh-CN')
  await visibleButton(page, 'fa-plus').click()
  await modal(page).locator('input[value="activation"]').check()
  await expect(modal(page)).toContainText('创建新的 API Key')
  await expect(modal(page)).toContainText('Key 将在首次使用后激活，激活后 30 天过期')
  await page.evaluate(() => (window.__noReload = true))
  // The modal covers the header: send the clicks to the language menu directly
  await page.getByRole('button', { name: '选择语言' }).dispatchEvent('click')
  await page.getByRole('option', { name: 'Français' }).dispatchEvent('click')
  await expect(modal(page)).toContainText("Créer une clé d'API")
  await expect(modal(page)).toContainText(
    'La clé sera activée à sa première utilisation et expirera 30 jours après l’activation'.replace(
      '’',
      "'"
    )
  )
  await expect(modal(page).locator('select:not([data-field=max-effort])').last()).toContainText(
    'Jours'
  )
  await expect(modal(page).getByRole('button', { name: '30\u00a0jours' })).toBeVisible()
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('apikeys.components : effort maximal envoyé à la création et à la modification', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 3200 })
  await open(page, LIST, 'en')
  const sent = []
  // Create (POST /admin/api-keys) and edit (PUT /admin/api-keys/:id)
  await page.route(
    (url) => url.pathname.startsWith('/admin/api-keys'),
    (route) => {
      const method = route.request().method()
      const create =
        method === 'POST' && new URL(route.request().url()).pathname === '/admin/api-keys'
      if (!create && method !== 'PUT') return route.fallback()
      sent.push([method, route.request().postDataJSON()])
      return route.fulfill({ json: { success: true, data: CREATED } })
    }
  )
  const field = () => modal(page).locator('[data-field=max-effort]')

  // Create: no limit by default, then medium
  await visibleButton(page, 'fa-plus').click()
  await expect(field()).toHaveValue('')
  await expect(modal(page)).toContainText('Max effort')
  await field().selectOption('medium')
  await modal(page).locator('input[type="text"]').first().fill('new-key')
  await modal(page).locator('button[type="submit"]').click()
  await expect(modal(page).locator('.font-mono')).toBeVisible()
  expect(sent.at(-1)).toEqual(['POST', expect.objectContaining({ maxEffort: 'medium' })])
  await closeX(page).click()
  await modal(page).locator('button').last().click()

  // Edit a key saved without the field: shown as no limit, then low
  await rowAction(page, 'fa-edit', 0)
  // The form is filled once the modal has loaded its lists
  await expect(modal(page).locator('input[type="text"]').first()).not.toHaveValue('')
  await expect(field()).toHaveValue('')
  await field().selectOption('low')
  await modal(page).locator('button[type="submit"]').click()
  await expect.poll(() => sent.at(-1)?.[0]).toBe('PUT')
  expect(sent.at(-1)[1].maxEffort).toBe('low')
})
