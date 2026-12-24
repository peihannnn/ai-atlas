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
const panel = (page: Page) => page.locator('.evidence-panel')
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
  await expect(panel(page).getByRole('heading', { name: 'Amazon' })).toBeVisible()
  const fresh = await context.newPage()
  await fresh.goto(page.url())
  await expect(investor(fresh, 'amazon')).toHaveAttribute('aria-pressed', 'true')
  await investor(page, 'nvidia').click()
  await page.goBack()
  await expect(panel(page)).toHaveCount(0)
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
  await expect(panel(page)).toContainText('Amazon')
  await groupButton(page, RIGHT).click()
  await expect(panel(page)).toHaveCount(0)
  await expect(page).toHaveURL(/anthropic\?group=right$/)
  await page.goBack()
  await expect(groupButton(page, BOTH)).toHaveAttribute('aria-pressed', 'true')
  await expect(investor(page, 'amazon')).toHaveAttribute('aria-pressed', 'true')
  // The group already showing changes nothing.
  await groupButton(page, BOTH).click()
  await expect(panel(page)).toContainText('Amazon')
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

test('Close returns focus to the investor, in view and in the same group', async ({ page }) => {
  await page.goto(`${PAIR}?investor=whale-rock-capital`)
  await expect(investor(page, 'whale-rock-capital')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => scrollTo(0, 0))
  await page.getByRole('button', { name: 'Close', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(panel(page)).toHaveCount(0)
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
  await expect(panel(page)).toContainText('Amazon')
  await page.getByRole('button', { name: 'Swap sides' }).click()
  await expect(h1(page)).toHaveText('Who invested in both Anthropic and OpenAI?')
  await expect(found(page)).toHaveText('4 of 63 match')
  await h1(page).getByRole('button', { name: 'OpenAI' }).click()
  await page.keyboard.type('mistral')
  await page.keyboard.press('Enter')
  await expect(h1(page)).toHaveText('Who invested in both Anthropic and Mistral AI?')
  await expect(found(page)).toBeEmpty()
})

// ---- The evidence panel
const side = (page: Page, company: string) => panel(page).getByRole('region', { name: company })
const isPhone = (info: { project: { name: string } }) => info.project.name === 'phone'

test('two aligned columns, each figure level with the same figure opposite', async ({ page }, info) => {
  test.skip(isPhone(info), 'the wide panel only')
  await page.goto(PAIR)
  await investor(page, 'amazon').click()
  await expect(side(page, 'OpenAI')).toContainText('$50B')
  await expect(side(page, 'OpenAI')).toContainText(/\$50B\s*1\s*partly conditional/)
  await expect(panel(page)).not.toContainText('stated by')
  await expect(side(page, 'OpenAI')).toContainText('One funding round, counted once: the Feb 2026 quotation reports it and our Mar 2026 note records its closing.')
  await expect(side(page, 'Anthropic')).toContainText('$5B')
  for (const part of ['h3', '.main-figures', '.main-figures + dl', '.records']) {
    const tops = await panel(page).locator(`.sides ${part}`).evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)))
    expect(tops, part).toHaveLength(2)
    expect(tops[0], part).toBe(tops[1])
  }
})

test('a compact summary, then evidence that opens', async ({ page }, info) => {
  test.skip(!isPhone(info), 'the compact panel only')
  await page.goto(PAIR)
  await investor(page, 'amazon').click()
  await expect(panel(page).getByRole('row', { name: /Contribution/ })).toContainText(/\$50B.*\$5B/s)
  await expect(panel(page).getByRole('row', { name: /Valuation/ })).toContainText(/\$730B.*Not stated/s)
  await expect(panel(page).getByRole('row', { name: /Date/ })).toContainText(/Mar 31, 2026.*May 28, 2026/s)
  await expect(panel(page).locator('blockquote').first()).toBeHidden()
  await panel(page).locator('summary', { hasText: 'OpenAI evidence' }).click()
  await expect(panel(page).locator('blockquote').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('each side keeps its own record, in the address and after a swap', async ({ page }, info) => {
  await page.goto(`${PAIR}?investor=amazon`)
  if (isPhone(info)) for (const s of await panel(page).locator('summary').all()) await s.click()
  const records = (company: string) => panel(page).getByRole('group', { name: `${company} records, by date` }).getByRole('button')
  await expect(records('OpenAI').first()).toHaveAttribute('aria-pressed', 'true')
  await records('Anthropic').last().click()
  await expect(page).toHaveURL(/rightRecord=/)
  await expect(records('Anthropic').last()).toHaveAttribute('aria-pressed', 'true')
  await expect(records('OpenAI').first()).toHaveAttribute('aria-pressed', 'true')
  await records('OpenAI').last().click()
  await expect(page).toHaveURL(/leftRecord=.*rightRecord=/)
  await expect(records('Anthropic').last()).toHaveAttribute('aria-pressed', 'true')
  await expect(records('OpenAI').last()).toBeFocused()
  const [left, right] = ['leftRecord', 'rightRecord'].map((k) => new URLSearchParams(page.url().split('?')[1]).get(k))
  await page.evaluate(() => scrollTo(0, 0))
  await page.getByRole('button', { name: 'Swap sides' }).click()
  await expect(page).toHaveURL(new RegExp(`leftRecord=${right}&rightRecord=${left}`))
  await page.reload()
  if (isPhone(info)) for (const s of await panel(page).locator('summary').all()) await s.click()
  await expect(records('Anthropic').last()).toHaveAttribute('aria-pressed', 'true')
})

test('quotations and our notes look and read differently, and link to their sources', async ({ page }, info) => {
  await page.goto(`${PAIR}?investor=amazon`)
  if (isPhone(info)) await panel(page).locator('summary').first().click()
  const quote = panel(page).locator('figure.quotation').first(), note = panel(page).locator('figure.note').first()
  await expect(quote.locator('blockquote')).toHaveText(/^“.*”$/)
  await expect(quote.locator('figcaption')).toHaveText(/^Quoted from Wikipedia: OpenAI.*citing TechCrunch/)
  await expect(note).toContainText('Our note')
  await expect(note).not.toContainText('“')
  await expect(note.locator('figcaption')).toContainText('Written from')
  for (const a of await panel(page).locator('figcaption a').all()) { await expect(a).toHaveAttribute('href', /^https?:/); await expect(a).toHaveAttribute('target', '_blank') }
})

test('a missing record is a gap, never a zero', async ({ page }) => {
  await page.goto(`${PAIR}?investor=softbank`)
  await expect(panel(page)).toContainText('No record found')
  await expect(panel(page)).toContainText('No source here says SoftBank invested in Anthropic. That is a gap in our records, not proof that it didn’t.')
  await expect(panel(page)).not.toContainText(/\$0/)
})

test('opening shows the name above the panel; Escape restores place, focus and filter', async ({ page }) => {
  await page.goto(PAIR)
  await page.getByLabel('Category').selectOption('Big tech')
  await investor(page, 'microsoft').focus()
  const before = await page.evaluate(() => scrollY)
  await page.keyboard.press('Enter')
  await expect(page.locator('#evidence-title')).toBeFocused()
  await expect.poll(async () => { const n = (await investor(page, 'microsoft').boundingBox())!, p = (await panel(page).boundingBox())!; return n.y > 60 && n.y + n.height <= p.y }).toBe(true)
  await page.keyboard.press('Escape')
  await expect(panel(page)).toHaveCount(0)
  await expect(investor(page, 'microsoft')).toBeFocused()
  expect(Math.abs(await page.evaluate(() => scrollY) - before)).toBeLessThan(3)
  await expect(found(page)).toHaveText('4 of 63 match')
  await expect(h1(page)).toHaveText('Who invested in both OpenAI and Anthropic?')
})

test('Escape in the site search belongs to the search, not the evidence', async ({ page }, info) => {
  await page.goto(`${PAIR}?investor=amazon`)
  await expect(panel(page)).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  const field = page.locator('dialog[open] input, header input').first()
  await expect(field).toBeFocused()
  await field.fill('mistral')
  await page.keyboard.press('Escape')
  // On a phone that one press closes the search. On a wide screen the reader is still in the field, where a second press must do nothing.
  if (!isPhone(info)) await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(panel(page)).toBeVisible()
})

test('tabbing to a control never leaves it under the panel', async ({ page }) => {
  await page.goto(`${PAIR}?investor=whale-rock-capital`)
  await expect(panel(page)).toContainText('No record found')
  await page.getByLabel('Category').focus()
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    const clear = await page.evaluate(() => { const r = document.activeElement!.getBoundingClientRect(), p = document.querySelector('.evidence-panel')!.getBoundingClientRect(), h = document.querySelector('header')!.getBoundingClientRect(); return r.top >= h.bottom && r.bottom <= p.top })
    expect(clear, `stop ${i + 1}`).toBe(true)
  }
})

test('when the sources fail to load, the panel says so and the network stays', async ({ page }) => {
  await page.route('**/evidence.json*', (r) => r.abort())
  await page.goto(`${PAIR}?investor=amazon`)
  await expect(panel(page)).toContainText('The sources didn’t load.')
  await expect(panel(page)).not.toContainText('No record found')
  await expect(investor(page, 'amazon')).toHaveAttribute('aria-pressed', 'true')
})

test('the panel takes half the window, expands on request, and never hides the chosen connection', async ({ page }, info) => {
  await page.goto(PAIR)
  const seen = () => page.evaluate(() => {
    const n = document.querySelector('main [aria-pressed="true"][data-id]')!.getBoundingClientRect(), p = document.querySelector('.evidence-panel')!.getBoundingClientRect(), h = document.querySelector('header')!.getBoundingClientRect()
    return n.top >= h.bottom && n.bottom <= p.top
  })
  const share = () => page.evaluate(() => document.querySelector('.evidence-panel')!.getBoundingClientRect().height / innerHeight)
  for (const id of ['altimeter-capital', 'amazon', 'nvidia']) {
    await investor(page, id).evaluate((e: HTMLElement) => e.click())
    await expect(panel(page).getByRole('button', { name: 'Expand' })).toHaveAttribute('aria-expanded', 'false')
    if (!isPhone(info)) {
      expect(await share(), id).toBeCloseTo(0.5, 1)
      // Both companies are in view too, so the whole relationship is.
      await expect.poll(() => page.evaluate(() => { const p = document.querySelector('.evidence-panel')!.getBoundingClientRect().top; return [...document.querySelectorAll('.company')].every((c) => { const r = c.getBoundingClientRect(); return r.top > 72 && r.bottom < p }) }), id).toBe(true)
    }
    await expect.poll(seen, id).toBe(true)
    const before = await share()
    await panel(page).getByRole('button', { name: 'Expand' }).click()
    await expect.poll(share, id).toBeGreaterThan(before + 0.05)
    await expect.poll(seen, `${id}, expanded`).toBe(true)
    await panel(page).getByRole('button', { name: 'Collapse' }).click()
    await expect.poll(share, id).toBeCloseTo(before, 1)
    await expect.poll(seen, `${id}, collapsed`).toBe(true)
  }
})

test('a long quotation opens in place, with its sources beside it either way', async ({ page }, info) => {
  await page.goto(`${PAIR}?investor=amazon`)
  if (isPhone(info)) await panel(page).locator('summary').first().click()
  const quote = panel(page).locator('figure.quotation').first()
  await expect(quote.locator('blockquote')).toHaveText(/…”$/)
  await expect(quote.locator('figcaption a')).toHaveCount(2)
  await quote.getByRole('button', { name: 'Show full quotation' }).click()
  await expect(quote.locator('blockquote')).toHaveText(/fundraise in history\.”$/)
  await expect(quote.locator('figcaption a')).toHaveCount(2)
  await expect(quote.getByRole('button', { name: 'Shorten quotation' })).toBeFocused()
})

test('moving through the panel with the keyboard never moves the network', async ({ page }) => {
  await page.goto(PAIR)
  await investor(page, 'amazon').click()
  await expect(page.locator('#evidence-title')).toBeFocused()
  const y = await page.evaluate(() => scrollY)
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(() => !!document.activeElement?.closest('details:not([open])'))) await page.keyboard.press('Enter')
    if (!await page.evaluate(() => !!document.activeElement?.closest('.evidence-panel'))) break
    expect(await page.evaluate(() => scrollY), `stop ${i + 1}`).toBe(y)
  }
})

test('a reference goes to the passage it stands for, without moving the network', async ({ page }) => {
  await page.goto(PAIR)
  await investor(page, 'amazon').click()
  await expect(page.locator('#evidence-title')).toBeFocused()
  const y = await page.evaluate(() => scrollY)
  await panel(page).getByRole('button', { name: 'Source 2: Wikipedia, citing TechCrunch' }).first().click()
  const passage = panel(page).locator('[data-ref="2"]')
  await expect(passage).toBeFocused()
  await expect(passage).toContainText('$110 billion')
  const seen = await passage.locator('.kind').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= document.querySelector('.title')!.getBoundingClientRect().bottom && r.bottom <= innerHeight })
  expect(seen).toBe(true)
  expect(await page.evaluate(() => scrollY)).toBe(y)
  // The other company's reference opens its own side, not this one.
  await panel(page).getByRole('button', { name: 'Source 3: anthropic.com' }).click()
  await expect(panel(page).locator('[data-ref="3"]')).toBeFocused()
  await expect(panel(page).locator('[data-ref="3"]')).toContainText('Series H')
})

test('the heading makes no claim about the companies until the evidence is here', async ({ page }, info) => {
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route('**/evidence.json*', async (r) => { await held; await r.continue() })
  await page.goto(`${PAIR}?investor=softbank`)
  const title = panel(page).locator('.title')
  await expect(panel(page)).toContainText('Opening the sources…')
  await expect(title).toHaveText(/^SoftBank\s*Expand\s*Close$/)
  release()
  await expect(panel(page)).toContainText('No record found')
  if (!isPhone(info)) await expect(title).toContainText('recorded only for OpenAI')
  // The same when the evidence never comes.
  await page.unroute('**/evidence.json*')
  await page.route('**/evidence.json*', (r) => r.abort())
  await page.reload()
  await expect(panel(page)).toContainText('The sources didn’t load.')
  await expect(title).toHaveText(/^SoftBank\s*Expand\s*Close$/)
})
