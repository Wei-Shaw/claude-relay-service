import { expect, test } from '@playwright/test'
import { forEachLocale, openScreen } from '../helpers.js'

// Zone quotaCards / balanceScripts / requests: quota cards page, request details page and its
// detail modal, the two admin modals of the user management page. BalanceScriptsView has no
// route: it is covered by lint and build only. Screenshots go to
// e2e/__screenshots__/quotaCards-balanceScripts-requests/
const ZONE = 'quotaCards-balanceScripts-requests'
const RAW_KEY = /\b[a-z]+(\.[a-zA-Z0-9]+){2,}\b/

const quotaCard = (page) => page.locator('.tab-content > .card')
const quotaTabs = (page) => quotaCard(page).locator('nav button')
const modal = (page) => page.locator('.modal-content')
const revokeModal = (page) => page.locator('.max-w-md.rounded-2xl')
const requestCard = (page) => page.locator('.request-details-container > .card')
const userRowButtons = (page) => page.locator('div.space-x-2 > button')
const statsModal = (page) => page.locator('div.max-w-4xl')
const roleModal = (page) => page.locator('div.w-96')

const noop = async () => {}

// Each screen: its fixture, what shows it is loaded, and its states. open() returns the element
// to capture, close() goes back to the plain screen
const SCREENS = {
  'quota-cards': {
    ready: async (page) => expect(quotaCard(page).locator('tbody code').first()).toBeVisible(),
    states: {
      page: { open: async (page) => quotaCard(page), close: noop },
      selected: {
        open: async (page) => {
          await quotaCard(page).locator('tbody input[type="checkbox"]').first().check()
          return quotaCard(page)
        },
        close: async (page) => quotaCard(page).locator('div.bg-blue-50 > button').nth(1).click()
      },
      deleteConfirm: {
        open: async (page) => {
          await quotaCard(page).locator('tbody td button').first().click()
          return modal(page)
        },
        close: async (page) => modal(page).locator('button').first().click()
      },
      create: {
        open: async (page) => {
          await quotaCard(page).locator('button').first().click()
          await modal(page).locator('select').selectOption('combo')
          return modal(page)
        },
        close: async (page) => modal(page).locator('button').first().click()
      },
      result: {
        open: async (page) => {
          // The list and the creation share one URL: answer the POST with the created cards
          await page.route('**/admin/quota-cards', (route) =>
            route.request().method() === 'POST'
              ? route.fulfill({
                  json: {
                    success: true,
                    data: [
                      { id: 'n1', code: 'QC-NEW1', type: 'quota', quotaAmount: 10 },
                      {
                        id: 'n2',
                        code: 'QC-NEW2',
                        type: 'combo',
                        quotaAmount: 5,
                        timeAmount: 1,
                        timeUnit: 'months'
                      }
                    ]
                  }
                })
              : route.fallback()
          )
          await page.addStyleTag({ content: '#toast-container { display: none !important }' })
          await quotaCard(page).locator('button').first().click()
          await modal(page).locator('button[type="button"]').last().click()
          await expect(modal(page)).toContainText('QC-NEW2')
          return modal(page)
        },
        close: async (page) => modal(page).locator('button').first().click()
      },
      redemptions: {
        open: async (page) => {
          await quotaTabs(page).nth(1).click()
          return quotaCard(page)
        },
        close: async (page) => quotaTabs(page).nth(0).click()
      },
      revoke: {
        open: async (page) => {
          await quotaTabs(page).nth(1).click()
          await quotaCard(page).locator('tbody td button').first().click()
          return revokeModal(page)
        },
        close: async (page) => {
          await revokeModal(page).locator('button').first().click()
          await quotaTabs(page).nth(0).click()
        }
      }
    }
  },
  'request-details': {
    ready: async (page) => expect(requestCard(page)).toContainText('claude-sonnet-4-5'),
    states: {
      page: { open: async (page) => requestCard(page), close: noop },
      detail: {
        open: async (page) => {
          await page.locator('.table-wrapper button:visible').first().click()
          const dialog = page.locator('.el-dialog')
          await expect(dialog).toContainText('thinking.budget_tokens')
          await expect(dialog.locator('.el-loading-mask')).toHaveCount(0)
          return dialog
        },
        close: async (page) => {
          await page.locator('.modal-close-button').click()
          await expect(page.locator('.el-dialog')).toHaveCount(0)
        }
      }
    }
  },
  'request-details-off': {
    ready: async (page) => expect(requestCard(page).locator('.fa-cog')).toBeVisible(),
    states: { page: { open: async (page) => requestCard(page), close: noop } }
  },
  'user-management': {
    ready: async (page) => expect(userRowButtons(page).first()).toBeVisible(),
    states: {
      stats: {
        open: async (page) => {
          await userRowButtons(page).nth(0).click()
          await expect(statsModal(page)).toContainText('alice-key')
          return statsModal(page)
        },
        close: async (page) => statsModal(page).locator('button').last().click()
      },
      role: {
        open: async (page) => {
          await userRowButtons(page).nth(3).click()
          await roleModal(page).locator('input[value="admin"]').check()
          return roleModal(page)
        },
        close: async (page) => roleModal(page).locator('button').first().click()
      }
    }
  }
}

async function openZoneScreen(page, name, locale) {
  await openScreen(page, `${ZONE}-${name}`, locale)
  await SCREENS[name].ready(page)
}

// Visit every state of a screen in turn; visit(state, element) runs while the state is open
async function eachState(page, name, visit) {
  for (const [state, { open, close }] of Object.entries(SCREENS[name].states)) {
    const target = await open(page)
    await expect(target).toBeVisible()
    await visit(state, target)
    await close(page)
    await expect(page.locator('.modal-content, .el-dialog, div.max-w-4xl, div.w-96')).toHaveCount(0)
  }
}

// zh-CN: compared by hand with the same captures taken before conversion (must be identical);
// de and ja: the longest and the densest languages, read for overflow
for (const name of Object.keys(SCREENS)) {
  for (const locale of ['zh-CN', 'de', 'ja']) {
    for (const scheme of ['light', 'dark']) {
      for (const width of [360, 1280]) {
        test(`captures ${name} ${locale} ${scheme} ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 })
          await page.emulateMedia({ colorScheme: scheme })
          await openZoneScreen(page, name, locale)
          await eachState(page, name, (state, target) =>
            target.screenshot({
              path: `e2e/__screenshots__/${ZONE}/${name}-${state}-${locale}-${scheme}-${width}.png`,
              animations: 'disabled'
            })
          )
        })
      }
    }
  }
}

// No raw key in the visible text of any state, in every language
for (const name of Object.keys(SCREENS)) {
  forEachLocale(`${ZONE}-${name}`, async ({ page }) => {
    await SCREENS[name].ready(page)
    await eachState(page, name, async () => {
      const text = await page.locator('body').innerText()
      expect(text.match(RAW_KEY)).toBeNull()
    })
  })
}

async function switchTo(page, language) {
  await page.evaluate(() => (window.__noReload = true))
  await page.locator('.glass-strong').first().getByRole('button', { name: '选择语言' }).click()
  await page.getByRole('option', { name: language }).click()
}

test('quotaCards : change de langue sans rechargement', async ({ page }) => {
  await openZoneScreen(page, 'quota-cards', 'zh-CN')
  await expect(quotaCard(page)).toContainText('额度卡管理')
  await switchTo(page, 'Français')
  await expect(quotaCard(page)).toContainText('Gestion des cartes de quota')
  await expect(quotaTabs(page).nth(1)).toHaveText('Utilisations des cartes')
  await expect(quotaCard(page).locator('tbody')).toContainText(/30\sj/)
  await expect(quotaCard(page).locator('tbody')).toContainText('Carte de quota')
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('requests : change de langue sans rechargement', async ({ page }) => {
  await openZoneScreen(page, 'request-details', 'zh-CN')
  await expect(requestCard(page)).toContainText('保留 1 天 6 小时')
  await switchTo(page, 'Français')
  await expect(requestCard(page)).toContainText('Détails des requêtes')
  await expect(requestCard(page)).toContainText(/Conservation\s:\s1\sj\s6\sh/)
  await expect(requestCard(page)).toContainText('Durée moyenne')
  await expect(requestCard(page).locator('input[placeholder^="Rechercher"]')).toHaveCount(1)
  expect(await page.evaluate(() => window.__noReload)).toBe(true)
})

test('quotaCards : confirmation de suppression traduite', async ({ page }) => {
  await openZoneScreen(page, 'quota-cards', 'de')
  await quotaCard(page).locator('tbody td button').first().click()
  await expect(modal(page)).toContainText('QC-7F3A-91B2-44D0')
  await expect(modal(page)).toContainText('löschen')
})

test('requests : export CSV, en-têtes traduits, valeurs au format de donnée', async ({ page }) => {
  await openZoneScreen(page, 'request-details', 'de')
  const download = page.waitForEvent('download')
  await requestCard(page).locator('button:has(.fa-file-export)').click()
  const stream = await (await download).createReadStream()
  let csv = ''
  for await (const chunk of stream) csv += chunk
  expect(csv.split('\n')[0]).toContain('Anfrage-ID')
  expect(csv).toContain('"$0.0421"')
  expect(csv).toContain('"71.43%"')
  expect(csv).toContain('"$1.50"')
})
