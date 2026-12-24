<script lang="ts">
  // The Compare page. The address holds the whole state: #/compare/<left>/<right>?group=<left|both|right>&investor=<id>
  // The group is what a phone shows. A wide screen shows all three, so it leaves the group out.
  import CompanyPicker from './CompanyPicker.svelte'
  import CompareNetwork from './CompareNetwork.svelte'
  import CompareRows from './CompareRows.svelte'
  import { compareInvestors, type ComparedInvestor } from './lib/compare.ts'
  import { exploreHash } from './lib/explore.js'
  import { shortName } from './lib/world.js'
  import type { Group } from './lib/network.ts'
  import type { Atlas } from './lib/types.ts'
  interface Props { atlas: Atlas; left: string; right: string; investor?: string; view?: string }
  let { atlas, left, right, investor, view }: Props = $props()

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
  const proof = $derived(selected ? [{ id: left, n: selected.leftEvidence.length }, { id: right, n: selected.rightEvidence.length }] : [])

  let pickLeft = $state<ReturnType<typeof CompanyPicker>>(), pickRight = $state<ReturnType<typeof CompanyPicker>>(), screen = $state(innerWidth)
  const wide = $derived(screen >= 1100)
  function address(a: string, b: string, who?: string, show?: Group) {
    const query = new URLSearchParams()
    if (show && !wide) query.set('group', VIEWS[show])
    if (who) query.set('investor', who)
    return `#/compare/${a}/${b}${query.size ? `?${query}` : ''}`
  }
  const change = (a: string, b: string) => { location.hash = address(a, b, selected?.id) }
  const swap = () => { location.hash = address(right, left, selected?.id, group === 'leftOnly' ? 'rightOnly' : group === 'rightOnly' ? 'leftOnly' : 'shared') }
  // No investor is in two groups, so showing another group also lets go of the chosen one.
  const show = (g: Group) => { if (g !== group) location.hash = address(left, right, undefined, g) }
  // Opening an investor is one step Back can undo. Moving between investors is not a step each.
  function select(id: string) { if (selected?.id === id) return clear(); const to = address(left, right, id, group); if (selected) location.replace(to); else location.hash = to }
  // Focus goes back to the name before Clear disappears. Only a keyboard needs the page to scroll there as well.
  function clear(e?: MouseEvent) {
    if (!selected) return
    document.querySelector<HTMLElement>(`main [data-id="${selected.id}"]`)?.focus({ preventScroll: !!e?.detail })
    location.hash = address(left, right, undefined, group)
  }
</script>

<svelte:window bind:innerWidth={screen} />
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<main onkeydown={(e) => e.key === 'Escape' && !(e.target as Element).closest('dialog') && clear()}>
  <div class="question">
    <h1>Who invested in both <button aria-haspopup="dialog" onclick={() => pickLeft?.show()}>{name(left)}</button> and <button aria-haspopup="dialog" onclick={() => pickRight?.show()}>{name(right)}</button>?</h1>
    {#if left !== right}<button class="swap" onclick={swap}>Swap sides</button>{/if}
  </div>
  {#if left === right}<p class="answer">That is {name(left)} twice. Choose a different company above.</p>
  {:else if missing.length}<p class="answer">We have no recorded investors in {missing.map(name).join(' or ')}.</p><p class="caveat">That is a gap in our sources. It doesn’t mean nobody invested. Choose another company above.</p>
  {:else}
    <p class="answer" role="status">{#if groups.shared.length}<b>{groups.shared.length}</b> of {all.length} recorded investors backed both.{:else}No shared investors found in our sources.{/if}</p>
    {#if wide}<CompareNetwork left={name(left)} right={name(right)} {groups} selected={selected?.id ?? null} onselect={select} />
    {:else}<CompareRows left={name(left)} right={name(right)} {groups} {group} onshow={show} selected={selected?.id ?? null} onselect={select} />{/if}
    <p class="caveat">“Only” means we found no record for the other company, not that there is none.</p>
  {/if}
  <div class="picked" role="status">{#if selected}
    <p><b>{selected.name}</b> {#each proof as p (p.id)}<span>{#if p.n}<a href={exploreHash({ focus: p.id, pair: selected.id, type: 'investment', from: selected.id, filter: 'funded' })}>{p.n} {p.n === 1 ? 'record' : 'records'} for {name(p.id)}</a>{:else}No record found for {name(p.id)}{/if}</span>{/each}</p><button onclick={clear}>Clear</button>
  {/if}</div>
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
  .swap, .picked button { flex: none; min-height: 44px; padding: 0; border: 0; background: none; font-weight: 600; color: var(--red); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; } .swap:hover, .picked button:hover { text-decoration-thickness: 2px; }
  main :focus-visible { outline-color: var(--red); }
  main :global([data-id]) { scroll-margin-block: calc(var(--bar) + 16px) 140px; }
  .answer { margin: 10px 0 34px; font: 21px/30px Newsreader, Georgia, serif; } .answer b { font-weight: 650; }
  .caveat { max-width: 62ch; margin: 30px 0 48px; font-size: 14px; line-height: 21px; color: var(--muted); } .answer + .caveat { margin-top: -26px; }
  .picked { position: sticky; bottom: 0; background: var(--paper); }
  .picked:has(p) { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 10px 0; border-top: 1px solid var(--ink); }
  .picked p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 26px; } .picked b { font: 480 23px/30px Newsreader, Georgia, serif; } .picked span { font-size: 15px; color: var(--muted); } .picked a { color: var(--ink); font-weight: 600; text-decoration-color: var(--red); text-underline-offset: 4px; }
  .question + .answer { margin-top: 12px; }
  @media (max-width: 1099px) {
    main { max-width: 720px; padding: 22px 20px 0; } .question { display: block; } h1 { font-size: 31px; } h1 button { text-underline-offset: 5px; } h1 button::before { content: ''; position: absolute; inset: -5px 0; }
    .answer { margin: 0 0 16px; font-size: 19px; line-height: 27px; } .answer + .caveat { margin-top: 0; }
    .picked b { flex-basis: 100%; } .picked:has(p) { align-items: flex-start; padding: 8px 0 4px; } .picked p { gap: 0 22px; }
    .picked a { display: inline-block; line-height: 40px; }
  }
</style>
