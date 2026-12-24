// What works today and must still work after the redesign. Written before any redesign change.
import { expect, test as base, type Page } from '@playwright/test'

// Every test also fails if the page throws. The web font is blocked so results don't depend on the network.
const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort())
    await use(page)
    expect(errors).toEqual([])
  },
})
const claim = (page: Page) => page.locator('#claim')
const dated = (page: Page, date: string) => page.locator('.pick button', { hasText: date })
const OCTOBER = '#/sea/openai/nvidia?filter=funded'

test('the investor view says how many it shows, and of how many', async ({ page }, info) => {
  await page.goto('./#/sea/openai?filter=funded')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(info.project.name === 'phone' ? 'OpenAI’s investors' : 'Who invested in OpenAI?')
  await expect(page.locator('.total')).toContainText(/\d+ of \d+ recorded investors/)
})

test('a company opens its evidence, and closing returns to it', async ({ page }) => {
  await page.goto('./#/sea/openai?filter=funded')
  await page.locator('[data-id="nvidia"]').click()
  await expect(claim(page)).toHaveText('Nvidia invested in OpenAI')
  await expect(claim(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(claim(page)).toHaveCount(0)
  await expect(page.locator('[data-id="nvidia"]')).toBeFocused()
})

test('a contribution, the round and the valuation stay apart', async ({ page }) => {
  await page.goto(`./${OCTOBER}`)
  await dated(page, 'Oct 2024').click()
  await expect(page.locator('dl > div')).toHaveText([/contribution\s*Undisclosed/, /Total raised in the round\s*\$6\.6B/, /valuation\s*\$157B/])
})

test('a copied address opens the same record', async ({ page, context }) => {
  await page.goto(`./${OCTOBER}`)
  await dated(page, 'Oct 2024').click()
  await expect(page).toHaveURL(/record=/)
  await expect(page.locator('.when')).toContainText('October 2024')
  const fresh = await context.newPage()
  await fresh.goto(page.url())
  await expect(fresh.locator('.when')).toContainText('October 2024')
})

test('a related tie is a preview, and Back returns to the same date', async ({ page }) => {
  await page.goto(`./${OCTOBER}`)
  await dated(page, 'Oct 2024').click()
  await expect(page.locator('.when')).toContainText('October 2024')
  await page.locator('.also button').click()
  await expect(claim(page)).toHaveText('Nvidia partnered with OpenAI')
  await page.goBack()
  await expect(claim(page)).toHaveText('Nvidia invested in OpenAI')
  await expect(page.locator('.when')).toContainText('October 2024')
})

test('the list holds everyone the map leaves out, and can be searched', async ({ page }) => {
  await page.goto('./#/sea/openai?filter=funded&view=list')
  const rows = page.locator('.table [role="row"]:not(.th)'), said = Number((await page.locator('.total b').innerText()).split(' ')[0])
  await expect(rows).toHaveCount(said)
  await page.getByRole('searchbox', { name: 'Find in this list' }).fill('thrive')
  await expect(rows).toHaveCount(1)
})

test('investors that also work with the company', async ({ page }) => {
  await page.goto('./#/sea/openai?filter=funded&view=list')
  await page.locator('.question button').click()
  await expect(page.locator('[data-id="nvidia"]')).toBeVisible()
  await expect(page.locator('[data-id="thrive-capital"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show all investors' }).click()
  await expect(page.locator('[data-id="thrive-capital"]')).toBeVisible()
})

test('search finds a company by another name', async ({ page }) => {
  await page.goto('./#/sea')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  await page.keyboard.type('Kimi')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/sea\/moonshot-ai-kimi$/)
})

// Links people may already have shared.
for (const [address, heading] of [['#/', /Who is behind/], ['#/who/openai', /Who is behind/], ['#/sea', /OpenAI/], ['#/sea/most', /Who backs the most/], ['#/sea/who-model-labs', /AI labs/], ['#/company/nvidia', /Nvidia/], ['#/company/openai/nvidia/business', /OpenAI/], ['#/network/openai/nvidia', /OpenAI/], ['#/sea/nobody-here', /don't have that one/]] as const)
  test(`${address} still opens, with no sideways scroll`, async ({ page }) => {
    await page.goto(`./${address}`)
    await expect(page.getByRole('heading', { level: 1 }).first()).toHaveAccessibleName(heading)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
