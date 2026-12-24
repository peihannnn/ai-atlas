// The Compare page, with the real data.
import { expect, test as base, type Page } from '@playwright/test'

const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort())
    await use(page)
    expect(errors).toEqual([])
  },
})
const PAIR = './#/compare/openai/anthropic'
const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const investor = (page: Page, id: string) => page.locator(`main [data-id="${id}"]`)
const pick = (page: Page) => page.locator('dialog.choose[open]')

test('shows the three groups and their counts', async ({ page }, info) => {
  await page.goto(PAIR)
  await expect(h1(page)).toHaveText('Who invested in both OpenAI and Anthropic?')
  await expect(page.locator('.answer')).toHaveText('19 of 63 recorded investors backed both.')
  if (info.project.name === 'desktop') {
    await expect(page.locator('h2')).toHaveText(['9 only OpenAI', '19 both companies', '35 only Anthropic'])
    await expect(page.locator('main [data-id]')).toHaveCount(63)
    await expect(page.locator('path.line')).toHaveCount(9 + 19 * 2 + 35)
  } else {
    await expect(page.locator('main [data-id]')).toHaveCount(19)
    await page.getByRole('button', { name: '35 only Anthropic' }).click()
    await expect(page.locator('main [data-id]')).toHaveCount(35)
    await page.getByRole('button', { name: '9 only OpenAI' }).click()
    await expect(page.locator('main [data-id]')).toHaveCount(9)
  }
})

test('choosing an investor lights its connections, and the address remembers it', async ({ page, context }) => {
  await page.goto(PAIR)
  await investor(page, 'amazon').click()
  await expect(page).toHaveURL(/investor=amazon/)
  await expect(page.locator('path.lit')).toHaveCount(2)
  await expect(page.locator('.picked')).toContainText('2 records for OpenAI')
  await expect(page.locator('.picked')).toContainText('3 records for Anthropic')
  const fresh = await context.newPage()
  await fresh.goto(page.url())
  await expect(investor(fresh, 'amazon')).toHaveAttribute('aria-pressed', 'true')
  await investor(page, 'nvidia').click()
  await page.goBack()
  await expect(page.locator('.picked')).toBeEmpty()
})

test('an investor on one side says the other has no record, and its evidence opens on the map', async ({ page }) => {
  await page.goto(`${PAIR}?investor=softbank`)
  await expect(page.locator('path.lit')).toHaveCount(1)
  await expect(page.locator('.picked')).toContainText('No record found for Anthropic')
  await page.locator('.picked a').click()
  await expect(page.locator('#claim')).toHaveText('SoftBank invested in OpenAI')
})

test('a company can be chosen with the keyboard, knowing the count first', async ({ page }) => {
  await page.goto(PAIR)
  await h1(page).getByRole('button', { name: 'Anthropic' }).focus()
  await page.keyboard.press('Enter')
  await expect(pick(page).getByRole('combobox')).toBeFocused()
  await expect(pick(page).getByRole('option').first()).toHaveText(/Anthropic\s*19/)
  await page.keyboard.type('mistral')
  await expect(pick(page).getByRole('option').first()).toHaveText(/Mistral AI\s*4/)
  await page.keyboard.press('Enter')
  await expect(h1(page)).toHaveText('Who invested in both OpenAI and Mistral AI?')
  await expect(h1(page).getByRole('button', { name: 'Mistral AI' })).toBeFocused()
  await page.goBack()
  await expect(h1(page)).toHaveText('Who invested in both OpenAI and Anthropic?')
})

test('on a phone, a shared link brings its investor into view and every line meets its name', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the narrow drawing only')
  await page.goto(`${PAIR}?investor=google`)
  await expect(investor(page, 'google')).toBeInViewport()
  const drift = await page.evaluate(() => {
    const top = document.querySelector('.spines')!.getBoundingClientRect().top
    return [...document.querySelectorAll('.spines li')].map((li, i) => { const r = li.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - top - (i * 46 + 23)) }).filter((d) => d > 1).length
  })
  expect(drift).toBe(0)
})

const PHONE_ONLY = 'only the narrow drawing has groups to switch'
const groupButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const LEFT = '9 only OpenAI', BOTH = '19 both', RIGHT = '35 only Anthropic'

test('switching group lets go of an investor outside it, and Back brings both back', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', PHONE_ONLY)
  await page.goto(PAIR)
  await investor(page, 'amazon').click()
  await expect(page.locator('.picked')).toContainText('Amazon')
  await groupButton(page, RIGHT).click()
  await expect(page.locator('.picked')).toBeEmpty()
  await expect(page).toHaveURL(/anthropic\?group=right$/)
  await page.goBack()
  await expect(groupButton(page, BOTH)).toHaveAttribute('aria-pressed', 'true')
  await expect(investor(page, 'amazon')).toHaveAttribute('aria-pressed', 'true')
  // The group already showing changes nothing.
  await groupButton(page, BOTH).click()
  await expect(page.locator('.picked')).toContainText('Amazon')
})

test('refresh, Back, Forward, a shared link and a swap all restore the group', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'phone', PHONE_ONLY)
  await page.goto(PAIR)
  await groupButton(page, LEFT).click()
  await groupButton(page, RIGHT).click()
  await expect(groupButton(page, RIGHT)).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(groupButton(page, RIGHT)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('main [data-id]')).toHaveCount(35)
  await page.goBack()
  await expect(groupButton(page, LEFT)).toHaveAttribute('aria-pressed', 'true')
  await page.goForward()
  await expect(groupButton(page, RIGHT)).toHaveAttribute('aria-pressed', 'true')
  const fresh = await context.newPage()
  await fresh.goto(page.url())
  await expect(groupButton(fresh, RIGHT)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Swap sides' }).click()
  await expect(page).toHaveURL(/anthropic\/openai\?group=left/)
  await expect(groupButton(page, RIGHT)).toHaveAttribute('aria-pressed', 'true')
  // An investor in the address wins over a group that doesn't hold it.
  await page.goto(`${PAIR}?group=both&investor=google`)
  await expect(groupButton(page, RIGHT)).toHaveAttribute('aria-pressed', 'true')
  await page.goto(`${PAIR}?group=nonsense`)
  await expect(groupButton(page, BOTH)).toHaveAttribute('aria-pressed', 'true')
})

test('Clear returns focus to the investor, in view and in the same group', async ({ page }) => {
  await page.goto(`${PAIR}?investor=whale-rock-capital`)
  await expect(investor(page, 'whale-rock-capital')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => scrollTo(0, 0))
  await page.getByRole('button', { name: 'Clear' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.picked')).toBeEmpty()
  await expect(investor(page, 'whale-rock-capital')).toBeFocused()
  await expect(investor(page, 'whale-rock-capital')).toBeInViewport()
  await expect(investor(page, 'whale-rock-capital')).toHaveAttribute('aria-pressed', 'false')
})

test('the group controls are three equal columns', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', PHONE_ONLY)
  for (const pair of ['openai/anthropic', 'physical-intelligence/thinking-machines-lab']) {
    await page.goto(`./#/compare/${pair}`)
    await expect(page.locator('.groups button')).toHaveCount(3)
    const boxes = await page.locator('.groups button').evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return { top: r.top, count: b.querySelector('b')!.getBoundingClientRect().top, width: Math.round(r.width), height: r.height, cut: b.scrollWidth > b.clientWidth } }))
    expect(new Set(boxes.map((b) => b.top)).size).toBe(1); expect(new Set(boxes.map((b) => b.count)).size).toBe(1); expect(new Set(boxes.map((b) => b.width)).size).toBe(1)
    for (const b of boxes) { expect(b.height).toBeGreaterThanOrEqual(44); expect(b.cut).toBe(false) }
  }
})

test('swapping keeps the investor', async ({ page }) => {
  await page.goto(`${PAIR}?investor=softbank`)
  await page.getByRole('button', { name: 'Swap sides' }).click()
  await expect(page).toHaveURL(/compare\/anthropic\/openai\?(group=right&)?investor=softbank$/)
  await expect(investor(page, 'softbank')).toHaveAttribute('aria-pressed', 'true')
})

test('arrow keys move through a list and Escape clears the choice', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'the wide drawing only')
  await page.goto(PAIR)
  await investor(page, 'amazon').focus()
  await page.keyboard.press('ArrowDown')
  await expect(investor(page, 'appaloosa')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/investor=appaloosa/)
  await expect(investor(page, 'appaloosa')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/investor=/)
})

test('pairs with nothing to draw explain themselves', async ({ page }) => {
  await page.goto('./#/compare/deepseek/duolingo')
  await expect(page.locator('.answer')).toHaveText('No shared investors found in our sources.')
  await page.goto('./#/compare/openai/nvidia')
  await expect(page.locator('.answer')).toHaveText('We have no recorded investors in Nvidia.')
  await page.goto('./#/compare/openai/openai')
  await expect(page.locator('.answer')).toContainText('That is OpenAI twice')
  await page.goto('./#/compare/openai/not-a-company')
  await expect(h1(page)).toHaveText("We don't have that one")
  await expect(page.locator('.intro')).toContainText('not-a-company')
  await page.goto('./#/compare')
  await expect(h1(page)).toHaveText('Who invested in both OpenAI and Anthropic?')
})

test('names never overlap or leave the page, at any width', async ({ page }, info) => {
  const widths = info.project.name === 'phone' ? [320, 390, 768, 1024] : [1100, 1280, 1920]
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 })
    for (const pair of ['openai/anthropic', 'anthropic/openai', 'deepseek/duolingo', 'physical-intelligence/anthropic']) {
      await page.goto(`./#/compare/${pair}`)
      await expect(page.locator('main [data-id]').first()).toBeVisible()
      const faults = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('.web button, .web .company, .web h2, .spines li span')].map((e) => ({ t: e.textContent, r: e.getBoundingClientRect() })), out: string[] = []
        if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways')
        boxes.forEach((a, i) => { if (a.r.left < 0 || a.r.right > innerWidth) out.push(`${a.t} is off the page`); for (const b of boxes.slice(i + 1)) if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2) out.push(`${a.t} touches ${b.t}`) })
        return out
      })
      expect(faults, `${pair} at ${width}`).toEqual([])
    }
  }
})

const field = (page: Page) => page.getByRole('textbox', { name: 'Find an investor in this comparison' })
const found = (page: Page) => page.locator('search [role=status]')
const places = (page: Page) => page.locator('main [data-id]').evaluateAll((all) => all.map((e) => [e.getAttribute('data-id'), Math.round(e.getBoundingClientRect().left), Math.round(e.getBoundingClientRect().top - e.closest('.web, .spines')!.getBoundingClientRect().top)]))

test('searching lights the matches, dims the rest and moves nothing', async ({ page }) => {
  await page.goto(PAIR)
  await expect(investor(page, 'blackrock')).toBeVisible()
  const before = await places(page)
  await field(page).fill('black')
  await expect(found(page)).toHaveText('2 of 63 match')
  await expect(page.locator('main [data-id].match')).toHaveText(['BlackRock', 'Blackstone'])
  await expect(page.locator('path.match')).toHaveCount(4)
  await expect(page.locator('main [data-id].unmatched')).toHaveCount(before.length - 2)
  expect(await places(page)).toEqual(before)
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(field(page)).toHaveValue('')
  await expect(field(page)).toBeFocused()
  await expect(page.locator('main .unmatched, main .match')).toHaveCount(0)
})

test('a category narrows the search, and nothing found says so', async ({ page }) => {
  await page.goto(PAIR)
  const category = page.getByLabel('Category')
  await expect(category.locator('option')).toHaveText(['All', 'Investment firms (53)', 'Big tech (4)', 'Chips (6)'])
  await category.selectOption('Big tech')
  await expect(found(page)).toHaveText('4 of 63 match')
  await field(page).fill('goog')
  await expect(found(page)).toHaveText('1 of 63 matches')
  await field(page).fill('zzz')
  await expect(found(page)).toHaveText('No investor here matches “zzz” in this category.')
  await expect(page.getByRole('button', { name: 'Go to first' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(category).toHaveValue('')
})

test('Enter goes to the first match, even in another group on a phone', async ({ page }, info) => {
  await page.goto(PAIR)
  await field(page).fill('whale')
  if (info.project.name === 'phone') await expect(page.locator('.groups button')).toHaveText(['0 of 9 only OpenAI', '0 of 19 both', '1 of 35 only Anthropic'])
  else await expect(page.locator('h2')).toHaveText(['0 of 9 only OpenAI', '0 of 19 both companies', '1 of 35 only Anthropic'])
  await page.keyboard.press('Enter')
  await expect(investor(page, 'whale-rock-capital')).toBeFocused()
  await expect(investor(page, 'whale-rock-capital')).toBeInViewport()
  await expect(investor(page, 'whale-rock-capital')).toHaveClass(/match/)
})

test('while filtering, up and down visit every match across the groups', async ({ page }) => {
  await page.goto(PAIR)
  await field(page).fill('capital')
  await expect(found(page)).toHaveText('13 of 63 match')
  await field(page).press('Enter')
  const at = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.id ?? '')
  // Back to the very first, then down through all of them. A press past either end stays put.
  const walk = async (key: string) => { const seen = [await at()]; for (let i = 0; i < 14; i++) { await page.keyboard.press(key); await page.waitForTimeout(60); const now = await at(); if (now !== seen.at(-1)) seen.push(now) } return seen }
  await walk('ArrowUp')
  await expect(investor(page, 'goanna-capital')).toBeFocused()
  const seen = await walk('ArrowDown')
  expect(seen).toHaveLength(13)
  expect(new Set(seen).size).toBe(13)
  expect(seen.slice(0, 4)).toEqual(['goanna-capital', 'thrive-capital', 'winslow-capital', 'altimeter-capital'])
  await expect(investor(page, 'whale-rock-capital')).toBeFocused()
  await expect(investor(page, 'whale-rock-capital')).toBeInViewport()
  // Without a filter, they stay in their own list.
  await page.getByRole('button', { name: 'Reset' }).click()
  await page.goto('about:blank'); await page.goto(`${PAIR}?group=left`)
  await investor(page, 'winslow-capital').focus()
  await page.keyboard.press('ArrowDown')
  await expect(investor(page, 'winslow-capital')).toBeFocused()
})

test('Escape empties the field before it clears the investor', async ({ page }) => {
  await page.goto(`${PAIR}?investor=nvidia`)
  await expect(investor(page, 'nvidia')).toHaveAttribute('aria-pressed', 'true')
  await field(page).fill('capital')
  await field(page).press('Escape')
  await expect(field(page)).toHaveValue('')
  await expect(page).toHaveURL(/investor=nvidia/)
  await field(page).press('Escape')
  await expect(page).not.toHaveURL(/investor=/)
})

test('curves never cross a name, and a tight window gets the compact drawing', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'wide windows only')
  for (const width of [1100, 1200, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const pair of ['openai/anthropic', 'anthropic/openai', 'openai/databricks', 'deepseek/duolingo']) {
      await page.goto('about:blank'); await page.goto(`./#/compare/${pair}`)
      await expect(page.locator('main [data-id]').first()).toBeVisible()
      const crossed = await page.evaluate(() => {
        const svg = document.querySelector('.web svg')?.getBoundingClientRect(), out = new Set<string>()
        if (!svg) return []
        const names = [...document.querySelectorAll('.web button, .web .company, .web h2')].map((e) => ({ text: e.textContent!, r: e.getBoundingClientRect() }))
        for (const line of document.querySelectorAll<SVGPathElement>('.web path.line')) for (let d = 0; d <= line.getTotalLength(); d += 3) {
          const p = line.getPointAtLength(d), x = p.x + svg.left, y = p.y + svg.top
          for (const { text, r } of names) if (x > r.left && x < r.right && y > r.top + 2 && y < r.bottom - 2) out.add(text)
        }
        return [...out]
      })
      expect(crossed, `${pair} at ${width}`).toEqual([])
    }
  }
  await page.goto(PAIR)
  await expect(page.locator('.web')).toBeVisible()
  await page.setViewportSize({ width: 1100, height: 900 })
  await expect(page.locator('.spines')).toBeVisible()
  await expect(page.locator('.web')).toHaveCount(0)
})

test('a filter outlasts choosing an investor and swapping, but not a new company', async ({ page }) => {
  await page.goto(PAIR)
  await page.getByLabel('Category').selectOption('Big tech')
  await investor(page, 'amazon').click()
  await expect(page.locator('.picked')).toContainText('Amazon')
  await page.getByRole('button', { name: 'Swap sides' }).click()
  await expect(h1(page)).toHaveText('Who invested in both Anthropic and OpenAI?')
  await expect(found(page)).toHaveText('4 of 63 match')
  await h1(page).getByRole('button', { name: 'OpenAI' }).click()
  await page.keyboard.type('mistral')
  await page.keyboard.press('Enter')
  await expect(h1(page)).toHaveText('Who invested in both Anthropic and Mistral AI?')
  await expect(found(page)).toBeEmpty()
})
