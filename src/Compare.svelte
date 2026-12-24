<script lang="ts">
  // The Compare page. The address holds the whole state: #/compare/<left>/<right>?group=<left|both|right>&investor=<id>&leftRecord=<key>&rightRecord=<key>
  // The group is what a phone shows. A wide screen shows all three, so it leaves the group out.
  import { tick } from 'svelte'
  import CompanyPicker from './CompanyPicker.svelte'
  import CompareNetwork from './CompareNetwork.svelte'
  import CompareRows from './CompareRows.svelte'
  import EvidencePanel from './EvidencePanel.svelte'
  import InvestorFilter from './InvestorFilter.svelte'
  import { compareInvestors, type ComparedInvestor } from './lib/compare.ts'
  import { matchingInvestors } from './lib/filter.ts'
  import { CATEGORIES, shortName } from './lib/world.js'
  import { layoutNetwork, type Group } from './lib/network.ts'
  import { measure } from './lib/measure.svelte.ts'
  import { proofOf } from './lib/proof.ts'
  import type { Atlas, EvidenceRecord } from './lib/types.ts'
  interface Props { atlas: Atlas; evidence: EvidenceRecord[] | null; failed: boolean; left: string; right: string; investor?: string; view?: string; records: (string | undefined)[] }
  let { atlas, evidence, failed, left, right, investor, view, records }: Props = $props()

  const name = (id: string): string => shortName(atlas.byId.get(id)!)
  const named = (list: ComparedInvestor[]) => list.map((x) => ({ ...x, name: name(x.id) })).sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const result = $derived(compareInvestors(left, right, atlas.links))
  const groups = $derived({ leftOnly: named(result.leftOnly), shared: named(result.shared), rightOnly: named(result.rightOnly) })
  const all = $derived([...groups.leftOnly, ...groups.shared, ...groups.rightOnly])
  const missing = $derived([left, right].filter((id, i) => !all.some((x) => (i ? x.rightEvidence : x.leftEvidence).length)))
  // An investor in the address that belongs to neither company is ignored.
  const selected = $derived(all.find((x) => x.id === investor) ?? null)
  const VIEWS: Record<Group, string> = { leftOnly: 'left', shared: 'both', rightOnly: 'right' }, ORDER = Object.keys(VIEWS) as Group[]
  // A chosen investor decides the group, so the two can never disagree. Without one, it is the group in the address.
  const group = $derived(ORDER.find((g) => groups[g].some((x) => x.id === selected?.id)) ?? ORDER.find((g) => VIEWS[g] === view) ?? (groups.shared.length ? 'shared' : groups.leftOnly.length >= groups.rightOnly.length ? 'leftOnly' : 'rightOnly'))
  const sides = $derived([left, right].map((id, i) => {
    const positions = (i ? selected?.rightEvidence : selected?.leftEvidence) ?? []
    return { id, name: name(id), proof: selected && evidence ? proofOf(atlas, evidence, selected.id, id, positions, records[i]) : null }
  }))

  // What the reader is looking for. Everything below follows from these two and the comparison.
  let words = $state(''), category = $state('')
  const categories = $derived((CATEGORIES as { group: string; name: string }[]).map((c) => ({ id: c.group, name: c.group === 'Investors' ? 'Investment firms' : c.name, n: all.filter((x) => atlas.byId.get(x.id)?.group === c.group).length })).filter((c) => c.n))
  // A category this pair doesn't have can't be left switched on, for example after Back.
  const chosenCategory = $derived(categories.some((c) => c.id === category) ? category : '')
  const matches = $derived(matchingInvestors(atlas, all.map((x) => x.id), words, chosenCategory))
  function reset() { words = ''; category = '' }
  // The compact drawing shows one group, so reaching a name may mean showing its group first.
  async function reach(id: string, block: ScrollLogicalPosition) {
    const g = ORDER.find((g) => groups[g].some((x) => x.id === id))!
    if (!wide && g !== group) await go(address(left, right, undefined, g), true)
    const button = nameButton(id)
    button?.focus({ preventScroll: true }); button?.scrollIntoView({ block })
  }
  const nameButton = (id: string) => document.querySelector<HTMLElement>(`main [data-id="${id}"]`)
  // Changes the address, then waits until the page has caught up with it.
  async function go(to: string, replace = false) {
    if (to === location.hash) return
    const changed = new Promise((done) => addEventListener('hashchange', done, { once: true }))
    if (replace) location.replace(to); else location.hash = to
    await changed; await tick()
  }
  const matched = $derived(ORDER.flatMap((g) => groups[g]).filter((x) => matches?.has(x.id)))
  function first() { const start = (!wide && matched.find((x) => groups[group].includes(x))) || matched[0]; if (start) reach(start.id, 'center') }
  // While filtering, up and down visit every match, in the order left, both, right. Otherwise they stay in the list they are in.
  function arrows(e: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], id = (e.target as HTMLElement).dataset.id
    if (!step || !id) return
    e.preventDefault()
    const list = matches ? matched : ORDER.map((g) => groups[g]).find((l) => l.some((x) => x.id === id))!
    const next = list[list.findIndex((x) => x.id === id) + step]
    if (next) reach(next.id, 'nearest')
  }

  let pickLeft = $state<ReturnType<typeof CompanyPicker>>(), pickRight = $state<ReturnType<typeof CompanyPicker>>(), room = $state(document.documentElement.clientWidth)
  const EDGE = 40, WIDEST = 1360
  // The backup fonts must match the stylesheet's, or names are measured in one font and drawn in another when the web fonts don't load.
  const SANS = "'Libre Franklin', Arial, sans-serif", SERIF = 'Newsreader, Georgia, serif'
  // Pixel sizes for names. A narrower window gets the smaller set before it gives up the wide drawing.
  const SIZES = [{ outer: 15, shared: 20, company: 34 }, { outer: 14, shared: 18, company: 30 }]
  const heading = $derived({ leftOnly: `only ${name(left)}`, shared: 'both companies', rightOnly: `only ${name(right)}` })
  const drawings = $derived(SIZES.map((size) => {
    const sized = (g: Group, font: string) => groups[g].map((x) => ({ id: x.id, name: x.name, width: measure(x.name, font) }))
    const outer = `500 ${size.outer}px ${SANS}`, big = `480 ${size.company}px ${SERIF}`
    return { size, ...layoutNetwork(Math.min(WIDEST, room) - 2 * EDGE, { leftOnly: sized('leftOnly', outer), shared: sized('shared', `450 ${size.shared}px ${SERIF}`), rightOnly: sized('rightOnly', outer) },
      { left: measure(name(left), big), right: measure(name(right), big) }, Math.max(...ORDER.map((g) => measure(heading[g], `500 14px ${SANS}`))) + 4) }
  }))
  const drawing = $derived(drawings.find((d) => d.readable))
  // The names decide the layout as much as the window does: long ones need the compact drawing sooner.
  const wide = $derived(!!drawing)
  function address(a: string, b: string, who?: string, show?: Group, keys: (string | undefined)[] = []) {
    const query = new URLSearchParams()
    if (show && !wide) query.set('group', VIEWS[show])
    if (who) query.set('investor', who)
    keys.forEach((key, i) => { if (key) query.set(i ? 'rightRecord' : 'leftRecord', key) })
    return `#/compare/${a}/${b}${query.size ? `?${query}` : ''}`
  }
  const change = (a: string, b: string) => { reset(); location.hash = address(a, b, selected?.id) }
  const swap = () => { location.hash = address(right, left, selected?.id, group === 'leftOnly' ? 'rightOnly' : group === 'rightOnly' ? 'leftOnly' : 'shared', records.toReversed()) }
  // No investor is in two groups, so showing another group also lets go of the chosen one.
  const show = (g: Group) => { if (g !== group) location.hash = address(left, right, undefined, g) }
  const record = (side: number, key: string) => go(address(left, right, selected?.id, group, records.with(side, key)), true)

  // The panel covers the foot of the drawing. If it would hide the chosen name, the page moves just enough, and moves back on closing.
  // Expanding lasts while the reader moves between investors, and ends when the panel closes.
  let expanded = $state(false)
  let foot = $state<HTMLElement>(), moved: { from: number; to: number } | null = null
  function reveal(id: string) {
    const box = nameButton(id)?.getBoundingClientRect()
    if (!box) return
    const from = moved && Math.abs(scrollY - moved.to) < 2 ? moved.from : scrollY, top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')), edge = innerHeight - (foot?.offsetHeight ?? 0)
    // Best is to show the name and the companies its line runs to. With too little room, the name stays, at the end nearer to them.
    const ends = [...document.querySelectorAll('main .company, main .ends')].map((e) => e.getBoundingClientRect())
    const high = Math.min(box.top, ...ends.map((r) => r.top)), low = Math.max(box.bottom, ...ends.map((r) => r.bottom)), GAP = 20
    if (low - high + 2 * GAP <= edge - top) { if (high < top + 8 || low > edge - 8) scrollBy(0, (high + low) / 2 - (top + edge) / 2) }
    else if (box.top < top + GAP || box.bottom > edge - GAP) scrollBy(0, high < box.top ? box.bottom - edge + GAP : box.top - top - GAP)
    moved = { from, to: scrollY }
  }
  // Runs for a click, a shared link, Back and a change of layout alike, and again when the sources arrive and the panel grows.
  const chosen = $derived(selected?.id)
  $effect(() => { const id = chosen; void wide; void evidence; void failed; void expanded; if (id) tick().then(() => reveal(id)) })
  // Opening an investor is one step Back can undo. Moving between investors is not a step each.
  async function select(id: string) {
    if (selected?.id === id) return clear()
    await go(address(left, right, id, group), !!selected)
    document.getElementById('evidence-title')?.focus({ preventScroll: true })
  }
  async function clear(e?: MouseEvent) {
    if (!selected) return
    const id = selected.id, back = moved && Math.abs(scrollY - moved.to) < 2 ? moved.from : null
    moved = null; expanded = false
    await go(address(left, right, undefined, group))
    if (back !== null) scrollTo(0, back)
    // Only a keyboard needs the page to follow the focus. A mouse or finger leaves it where it was.
    nameButton(id)?.focus({ preventScroll: !!e?.detail })
  }
  // Escape belongs to the site search or an open dialog first, if the reader is in one.
  function escape(e: KeyboardEvent) { if (e.key === 'Escape' && !e.defaultPrevented && !(e.target as Element).closest?.('header') && !document.querySelector('dialog[open], :popover-open')) clear() }
</script>

<svelte:window onkeydown={escape} onresize={() => (room = document.documentElement.clientWidth)} />
<main class={['comparing', !wide && 'compact']}>
  <div class="question">
    <h1>Who invested in both <button aria-haspopup="dialog" onclick={() => pickLeft?.show()}>{name(left)}</button> and <button aria-haspopup="dialog" onclick={() => pickRight?.show()}>{name(right)}</button>?</h1>
    {#if left !== right}<button class="swap" onclick={swap}>Swap sides</button>{/if}
  </div>
  {#if left === right}<p class="answer">That is {name(left)} twice. Choose a different company above.</p>
  {:else if missing.length}<p class="answer">We have no recorded investors in {missing.map(name).join(' or ')}.</p><p class="caveat">That is a gap in our sources. It doesn’t mean nobody invested. Choose another company above.</p>
  {:else}
    <p class="answer" role="status">{#if groups.shared.length}<b>{groups.shared.length}</b> of {all.length} recorded investors backed both.{:else}No shared investors found in our sources.{/if}</p>
    <InvestorFilter bind:words bind:category={() => chosenCategory, (c) => (category = c)} {categories} total={all.length} found={matches?.size ?? null} onfirst={first} onreset={reset} />
    <div role="presentation" onkeydown={arrows}>
    {#if drawing}<CompareNetwork left={name(left)} right={name(right)} {groups} {drawing} {heading} {matches} selected={selected?.id ?? null} onselect={select} />
    {:else}<CompareRows left={name(left)} right={name(right)} {groups} {matches} {group} onshow={show} selected={selected?.id ?? null} onselect={select} />{/if}
    </div>
    <p class="caveat">“Only” means we found no record for the other company, not that there is none.</p>
  {/if}
  {#if selected}<div class="picked" bind:this={foot}>{#key selected.id}<EvidencePanel investor={selected.name} {sides} sources={evidence ? 'ready' : failed ? 'failed' : 'loading'} compact={!wide} {room} {expanded} onexpand={() => (expanded = !expanded)} onrecord={record} onclose={clear} />{/key}</div>{/if}
</main>
<CompanyPicker bind:this={pickLeft} {atlas} other={right} onpick={(id) => change(id, right)} />
<CompanyPicker bind:this={pickRight} {atlas} other={left} onpick={(id) => change(left, id)} />

<style>
  main { max-width: 1360px; margin: 0 auto; padding: 40px 40px 0; }
  .question { display: flex; align-items: flex-end; justify-content: space-between; gap: 32px; }
  h1 { font: 430 44px/1.14 Newsreader, Georgia, serif; letter-spacing: -0.018em; }
  h1 button { position: relative; padding: 0; border: 0; background: none; font: inherit; letter-spacing: inherit; text-decoration: underline; text-decoration-color: var(--red); text-decoration-thickness: 2px; text-underline-offset: 7px; }
  h1 button:hover { color: var(--red); }
  h1 button::after { content: ''; display: inline-block; width: 0.2em; height: 0.2em; margin: 0 0.1em 0.18em 0.22em; border: solid var(--red); border-width: 0 2px 2px 0; transform: rotate(45deg); }
  .swap { flex: none; min-height: 44px; padding: 0; border: 0; background: none; font-weight: 600; color: var(--red); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; } .swap:hover { text-decoration-thickness: 2px; }
  main :focus-visible { outline-color: var(--red); }
  /* What the browser scrolls to must clear the bar above and the panel below. Controls inside the panel are left out, or using them would move the network. */
  main.comparing { --cover: 0px; } main:has(:global(.evidence-panel)) { --cover: 64dvh; } main:has(:global(.evidence-panel.expanded)) { --cover: calc(100dvh - var(--bar) - 104px); }
  main > :not(.picked) :global(:is(button, input, select)), .question :global(button) { scroll-margin-block: calc(var(--bar) + 16px) calc(var(--cover) + 16px); }
  .answer { margin: 10px 0 18px; font: 21px/30px Newsreader, Georgia, serif; } .answer b { font-weight: 650; }
  .caveat { max-width: 62ch; margin: 30px 0 48px; font-size: 14px; line-height: 21px; color: var(--muted); } .answer + .caveat { margin-top: -26px; }
  .picked { position: sticky; z-index: 2; bottom: 0; }
  .question + .answer { margin-top: 12px; }
  main.compact {
    max-width: 720px; padding: 22px 20px 0; .question { display: block; } h1 { font-size: 31px; } h1 button { text-underline-offset: 5px; } h1 button::before { content: ''; position: absolute; inset: -5px 0; }
    .answer { margin: 0 0 16px; font-size: 19px; line-height: 27px; } .answer + .caveat { margin-top: 0; }
  }
</style>
