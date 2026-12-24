<script lang="ts">
  // The narrow drawing: each company is a line down its own edge, and every investor branches off the ones it backed.
  import { onMount } from 'svelte'
  import type { Group } from './lib/network.ts'
  interface Props { left: string; right: string; groups: Record<Group, { id: string; name: string }[]>; group: Group; matches: Set<string> | null; selected: string | null; onselect: (id: string) => void; onshow: (group: Group) => void }
  let { left, right, groups, matches, group, selected, onselect, onshow }: Props = $props()
  const ROW = 46, BEND = 12
  let width = $state(335), names = $state<number[]>([])
  const list = $derived(groups[group]), height = $derived(list.length * ROW)
  const look = (id: string) => (matches ? (matches.has(id) ? 'match' : 'unmatched') : '')
  const count = (g: Group) => groups[g].filter((x) => matches?.has(x.id)).length
  const y = (i: number) => i * ROW + ROW / 2
  // From the name out to the edge, then a rounded turn upwards to join the company's line.
  function branch(i: number, side: 'left' | 'right') {
    const half = (names[i] ?? 0) / 2 + 10, edge = side === 'left' ? 1 : width - 1, turn = side === 'left' ? edge + BEND : edge - BEND
    const from = group === 'shared' ? width / 2 + (side === 'left' ? -half : half) : side === 'left' ? 34 : width - 34
    return `M${from} ${y(i)}H${turn}Q${edge} ${y(i)} ${edge} ${y(i) - BEND}`
  }
  // A shared link can point at an investor far down the list.
  let spines = $state<HTMLElement>()
  onMount(() => { if (selected) requestAnimationFrame(() => spines?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' })) })
  const sides = $derived((['left', 'right'] as const).filter((s) => group === 'shared' || group === `${s}Only`))
</script>

<div class="groups" role="group" aria-label="Which investors to show">
  {#each [['leftOnly', `only ${left}`], ['shared', 'both'], ['rightOnly', `only ${right}`]] as const as [g, text] (g)}<button aria-pressed={group === g} onclick={() => onshow(g)}><b>{#if matches}{count(g)} <small>of {groups[g].length}</small>{:else}{groups[g].length}{/if}</b> {text}</button>{/each}
</div>
<div class="ends" aria-hidden="true"><span class={[!sides.includes('left') && 'absent']}>{left}</span><span class={[!sides.includes('right') && 'absent']}>{right}</span></div>
{#if list.length}
  <div class={['spines', group]} bind:clientWidth={width} bind:this={spines}>
    <svg {width} {height} aria-hidden="true">
      {#each sides as s (s)}{@const x = s === 'left' ? 1 : width - 1}<path d="M{x} {y(list.length - 1) - BEND}V5" /><path class="tip" d="M{x} -3l-4 9h8z" />{/each}
      {#each list as x, i (x.id)}{#each sides as s (s)}<path class={[look(x.id), selected === x.id && 'lit']} d={branch(i, s) + (selected === x.id ? 'V5' : '')} />{/each}{/each}
    </svg>
    <ul>{#each list as x, i (x.id)}<li><button data-id={x.id} tabindex={matches && !matches.has(x.id) && selected !== x.id ? -1 : 0} class={[look(x.id), selected === x.id && 'lit']} aria-pressed={selected === x.id} onclick={() => onselect(x.id)}><span bind:clientWidth={() => names[i] ?? 0, (w) => (names[i] = w)}>{x.name}</span></button></li>{/each}</ul>
  </div>
{:else}<p class="empty">No investors in this group.</p>{/if}

<style>
  /* Three equal columns in the same order as the drawing: left company, both, right company. */
  .groups { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-block: 1px solid var(--ink); }
  .groups button { display: flex; flex-direction: column; align-items: center; padding: 8px 4px 11px; border: 0; background: none; font-size: 14px; line-height: 18px; text-align: center; color: var(--muted); }
  .groups b { display: block; font: 480 26px/30px Newsreader, Georgia, serif; color: var(--ink); }
  .groups [aria-pressed='true'] { color: var(--ink); font-weight: 600; box-shadow: inset 0 -3px var(--red); } .groups [aria-pressed='true'] b { color: var(--red); }
  .ends { display: flex; justify-content: space-between; gap: 20px; margin: 22px 0 8px; font: 480 23px/28px Newsreader, Georgia, serif; } .absent { opacity: 0.35; }
  .spines { position: relative; }
  svg { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
  path { fill: none; stroke: var(--ink); stroke-width: 1; } path.match { stroke-width: 1.75; } path.unmatched { opacity: 0.12; } path.lit { opacity: 1; stroke: var(--red); stroke-width: 2.5; } path.tip { fill: var(--ink); stroke: none; }
  ul button { display: flex; align-items: center; justify-content: center; width: 100%; height: 46px; padding: 0 40px; border: 0; background: none; font: 450 18px/20px Newsreader, Georgia, serif; }
  .leftOnly ul button { justify-content: flex-start; padding-right: 0; text-align: left; } .rightOnly ul button { justify-content: flex-end; padding-left: 0; text-align: right; }
  .groups small { font: 500 14px/1 'Libre Franklin', Arial, sans-serif; color: var(--muted); }
  ul button.unmatched { opacity: 0.32; }
  ul button.lit { opacity: 1; color: var(--red); } button:focus-visible { outline-color: var(--red); outline-offset: -2px; }
  .empty { padding: 16px 0; color: var(--muted); }
</style>
