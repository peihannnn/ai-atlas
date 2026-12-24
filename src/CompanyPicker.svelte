<script lang="ts">
  // Choosing one side of a comparison. The number says how many investors each choice would share, before you choose.
  import { tick } from 'svelte'
  import { search } from './lib/atlas.js'
  import { investorsOf } from './lib/compare.ts'
  import { shortName } from './lib/world.js'
  import type { Atlas, Company } from './lib/types.ts'
  interface Props { atlas: Atlas; other: string; onpick: (id: string) => void }
  let { atlas, other, onpick }: Props = $props()
  const uid = $props.id()
  let box = $state<HTMLDialogElement>(), open = $state(false), query = $state(''), at = $state(0)
  export async function show() { query = ''; at = 0; open = true; await tick(); box?.showModal(); box?.querySelector('input')?.focus() }

  const otherName = $derived(shortName(atlas.byId.get(other)!))
  const choices = $derived.by(() => {
    if (!open) return []
    const theirs = new Set(investorsOf(other, atlas.links))
    return atlas.companies.filter((c) => c.id !== other).map((c) => { const own = new Set(investorsOf(c.id, atlas.links)); return { id: c.id, name: shortName(c), investors: own.size, shared: [...own].filter((id) => theirs.has(id)).length } })
      .sort((a, b) => b.shared - a.shared || b.investors - a.investors || a.name.localeCompare(b.name, 'en'))
  })
  // Companies without recorded investors only appear when searched for, so the gap can be explained.
  const found = $derived.by(() => {
    if (!query.trim()) return choices.filter((c) => c.investors)
    const hits = new Set((search(atlas, query, 40) as Company[]).map((c) => c.id))
    return choices.filter((c) => hits.has(c.id))
  })
  function choose(id: string | undefined) { if (id) { box?.close(); onpick(id) } }
  function key(e: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (step) { e.preventDefault(); at = Math.max(0, Math.min(found.length - 1, at + step)); tick().then(() => box?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })) }
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); choose(found[at]?.id) }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<dialog class="choose" bind:this={box} aria-label="Compare {otherName} with" onclose={() => (open = false)} onkeydown={key} onclick={(e) => e.target === box && box?.close()}>
  {#if open}<div class="sheet">
    <div class="seekbar"><input type="text" role="combobox" autocomplete="off" aria-expanded="true" aria-controls="{uid}-list" aria-activedescendant={found[at] ? `${uid}-${at}` : undefined} aria-label="Compare {otherName} with" placeholder="Compare {otherName} with" bind:value={query} oninput={() => (at = 0)} /><button onclick={() => box?.close()}>Close</button></div>
    <p class="columns"><span>Company</span><span>Investors shared with {otherName}</span></p>
    <ul id="{uid}-list" role="listbox" aria-label="Companies">
      {#each found as c, i (c.id)}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <li id="{uid}-{i}" role="option" aria-selected={i === at} onpointermove={() => (at = i)} onclick={() => choose(c.id)}><span>{c.name}</span>{#if c.investors}<b class={[!c.shared && 'zero']}>{c.shared}</b>{:else}<small>no investors on record</small>{/if}</li>
      {/each}
    </ul>
    {#if !found.length}<p class="nothing" role="status">Nothing found. Try a shorter name.</p>{/if}
  </div>{/if}
</dialog>

<style>
  .choose { width: min(520px, 100vw); height: fit-content; margin: 14vh auto auto; border: 1px solid var(--ink); }
  .choose::backdrop { background: rgb(33 29 22 / 0.3); }
  .seekbar { display: flex; border-bottom: 1px solid var(--ink); }
  input { flex: 1; min-width: 0; height: 58px; padding: 0 20px; border: 0; background: none; font-size: 18px; outline: none; }
  input::placeholder { color: var(--muted); opacity: 1; }
  .seekbar button { padding: 0 20px; border: 0; background: none; font-size: 15px; color: var(--muted); } .seekbar button:hover { color: var(--ink); } .seekbar button:focus-visible { outline-offset: -4px; }
  .columns { display: flex; justify-content: space-between; padding: 12px 20px 6px; font-size: 13px; color: var(--muted); }
  ul { max-height: min(50vh, 440px); overflow-y: auto; padding-bottom: 8px; }
  li { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 42px; padding: 0 20px; cursor: pointer; }
  li[aria-selected='true'] { background: var(--soft); }
  li span { font: 460 19px/24px Newsreader, Georgia, serif; } b { font-weight: 600; font-variant-numeric: tabular-nums; } .zero { font-weight: 400; color: var(--muted); } small { font-size: 13px; color: var(--muted); }
  .nothing { padding: 8px 20px 20px; color: var(--muted); }
  @media (max-width: 759px) { .choose { height: 100dvh; margin: 0; border: 0; } .sheet { display: flex; flex-direction: column; height: 100%; } ul { flex: 1; max-height: none; } li { min-height: 48px; } }
</style>
