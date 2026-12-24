<script lang="ts">
  // The wide drawing. HTML draws the names, so they are real buttons; SVG behind them draws the curves.
  import { layoutNetwork, type Group, type Label } from './lib/network.ts'
  interface Props { left: string; right: string; groups: Record<Group, { id: string; name: string }[]>; selected: string | null; onselect: (id: string) => void }
  let { left, right, groups, selected, onselect }: Props = $props()

  const FONT = { heading: "500 14px 'Libre Franklin'", outer: "500 15px 'Libre Franklin'", shared: "450 20px Newsreader", company: "480 34px Newsreader" }
  const ORDER: Group[] = ['leftOnly', 'shared', 'rightOnly']
  let width = $state(1200), over = $state<string | null>(null), fonts = $state(0)
  // Names are measured before they are placed, and again once the web fonts have arrived.
  $effect(() => { const again = () => fonts++; document.fonts.ready.then(again); document.fonts.addEventListener('loadingdone', again); return () => document.fonts.removeEventListener('loadingdone', again) })
  const pen = document.createElement('canvas').getContext('2d')!
  const measure = (text: string, font: string) => { pen.font = font; return Math.ceil(pen.measureText(text).width) }
  const label = (font: string) => (x: { id: string; name: string }): Label => ({ ...x, width: measure(x.name, font) })
  const heading = $derived({ leftOnly: `only ${left}`, shared: 'both companies', rightOnly: `only ${right}` })
  const drawing = $derived.by(() => {
    void fonts
    return layoutNetwork(width, { leftOnly: groups.leftOnly.map(label(FONT.outer)), shared: groups.shared.map(label(FONT.shared)), rightOnly: groups.rightOnly.map(label(FONT.outer)) }, { left: measure(left, FONT.company), right: measure(right, FONT.company) }, Math.max(...ORDER.map((g) => measure(heading[g], FONT.heading))) + 4)
  })
  const lit = $derived(over ?? selected)
  // Up and down move through a list, so 63 names don't mean 63 presses of Tab to look around.
  function move(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const all = [...e.currentTarget.querySelectorAll('button')]
    all[all.indexOf(e.target as HTMLButtonElement) + step]?.focus()
  }
</script>

<div class="web" bind:clientWidth={width} style:height="{drawing.height}px">
  <svg {width} height={drawing.height} aria-hidden="true">
    <defs>{#each ['ink', 'rust'] as c (c)}<marker id="arrow-{c}" class={c} viewBox="0 0 9 8" refX="9" refY="4" markerWidth="9" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 9 4 0 8z" /></marker>{/each}</defs>
    {#each drawing.connections as c (c.investorId + c.side)}<path class={['line', lit && 'faded']} d={c.path} marker-end="url(#arrow-ink)" />{/each}
    <!-- Drawn again on top, so other curves never cross the one being read. -->
    {#each drawing.connections.filter((c) => c.investorId === lit) as c (c.side)}<path class="line lit" d={c.path} marker-end="url(#arrow-rust)" />{/each}
  </svg>
  <p class="company" style:left="{drawing.companies.left.x}px" style:top="{drawing.companies.left.y}px">{left}</p>
  <p class="company" style:left="{drawing.companies.right.x}px" style:top="{drawing.companies.right.y}px">{right}</p>
  {#each ORDER as g (g)}
    <h2 id="group-{g}" class={g} style:left="{drawing.headings[g].x}px" style:top="{drawing.headings[g].y}px"><b>{groups[g].length}</b> {heading[g]}</h2>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <ul aria-labelledby="group-{g}" onkeydown={move}>
      {#each drawing.labels.filter((l) => l.group === g) as l (l.id)}<li><button class={[g === 'shared' && 'shared', lit === l.id && 'lit']} data-id={l.id} style:left="{l.x}px" style:top="{l.y}px" aria-pressed={selected === l.id} onclick={() => onselect(l.id)} onpointerenter={() => (over = l.id)} onpointerleave={() => (over = null)}>{l.name}</button></li>{/each}
    </ul>
  {/each}
</div>

<style>
  .web { position: relative; }
  svg { position: absolute; inset: 0; overflow: visible; }
  .line { fill: none; stroke: var(--ink); stroke-width: 1; opacity: 0.42; transition: opacity 0.15s; }
  .line.faded { opacity: 0.16; }
  .line.lit { stroke: var(--red); stroke-width: 2; opacity: 1; }
  marker.ink path { fill: var(--ink); } marker.rust path { fill: var(--red); }
  .company { position: absolute; font: 480 34px/1 Newsreader, Georgia, serif; white-space: nowrap; transform: translateY(-54%); }
  h2 { position: absolute; font: 500 14px/18px 'Libre Franklin', Arial, sans-serif; letter-spacing: 0; color: var(--muted); white-space: nowrap; }
  h2 b { display: block; font: 460 30px/32px Newsreader, Georgia, serif; color: var(--ink); }
  h2.leftOnly { text-align: right; transform: translateX(-100%); } h2.shared { text-align: center; transform: translateX(-50%); }
  button { position: absolute; padding: 0; border: 0; background: none; font: 500 15px/22px 'Libre Franklin', Arial, sans-serif; white-space: nowrap; transform: translateY(-50%); }
  button.shared { font: 450 20px/34px Newsreader, Georgia, serif; }
  button.lit { color: var(--red); }
  button[aria-pressed='true'] { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 5px; }
  button:focus-visible { outline-color: var(--red); outline-offset: 1px; }
  @media (prefers-reduced-motion: reduce) { .line { transition: none; } }
</style>
