<script lang="ts">
  // The wide drawing. HTML draws the names, so they are real buttons; SVG behind them draws the curves.
  import type { Group, Network } from './lib/network.ts'
  interface Props { left: string; right: string; groups: Record<Group, { id: string; name: string }[]>; drawing: Network & { size: { outer: number; shared: number; company: number } }; heading: Record<Group, string>; matches: Set<string> | null; selected: string | null; onselect: (id: string) => void }
  let { left, right, groups, drawing, heading, matches, selected, onselect }: Props = $props()

  const ORDER: Group[] = ['leftOnly', 'shared', 'rightOnly']
  let over = $state<string | null>(null)
  const lit = $derived(over ?? selected)
  const look = (id: string) => (matches ? (matches.has(id) ? 'match' : 'unmatched') : '')
  const count = (g: Group) => groups[g].filter((x) => matches?.has(x.id)).length
</script>

<div class="web" style:height="{drawing.height}px" style:--outer="{drawing.size.outer}px" style:--shared="{drawing.size.shared}px" style:--company="{drawing.size.company}px">
  <svg width={drawing.width} height={drawing.height} aria-hidden="true">
    <defs>{#each ['ink', 'rust'] as c (c)}<marker id="arrow-{c}" class={c} viewBox="0 0 9 8" refX="9" refY="4" markerWidth="9" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 9 4 0 8z" /></marker>{/each}</defs>
    {#each drawing.connections as c (c.investorId + c.side)}<path class={['line', lit && 'faded', look(c.investorId)]} d={c.path} marker-end="url(#arrow-ink)" />{/each}
    <!-- Drawn again on top, so other curves never cross the one being read. -->
    {#each drawing.connections.filter((c) => c.investorId === lit) as c (c.side)}<path class="line lit" d={c.path} marker-end="url(#arrow-rust)" />{/each}
  </svg>
  <p class="company" style:left="{drawing.companies.left.x}px" style:top="{drawing.companies.left.y}px">{left}</p>
  <p class="company" style:left="{drawing.companies.right.x}px" style:top="{drawing.companies.right.y}px">{right}</p>
  {#each ORDER as g (g)}
    <h2 id="group-{g}" class={g} style:left="{drawing.headings[g].x}px" style:top="{drawing.headings[g].y}px"><b>{#if matches}{count(g)} <small>of {groups[g].length}</small>{:else}{groups[g].length}{/if}</b> {heading[g]}</h2>
    <ul aria-labelledby="group-{g}">
      {#each drawing.labels.filter((l) => l.group === g) as l (l.id)}<li><button class={[g === 'shared' && 'shared', look(l.id), lit === l.id && 'lit']} tabindex={matches && !matches.has(l.id) && selected !== l.id ? -1 : 0} data-id={l.id} style:left="{l.x}px" style:top="{l.y}px" aria-pressed={selected === l.id} onclick={() => onselect(l.id)} onpointerenter={() => (over = l.id)} onpointerleave={() => (over = null)}>{l.name}</button></li>{/each}
    </ul>
  {/each}
</div>

<style>
  .web { position: relative; }
  svg { position: absolute; inset: 0; overflow: visible; }
  .line { fill: none; stroke: var(--ink); stroke-width: 1; opacity: 0.42; transition: opacity 0.15s; }
  .line.faded { opacity: 0.16; }
  .line.match { stroke-width: 1.5; opacity: 0.9; }
  .line.unmatched { opacity: 0.08; }
  .line.lit { stroke: var(--red); stroke-width: 2; opacity: 1; }
  marker.ink path { fill: var(--ink); } marker.rust path { fill: var(--red); }
  .company { position: absolute; font: 480 var(--company)/1 Newsreader, Georgia, serif; white-space: nowrap; transform: translateY(-54%); }
  h2 { position: absolute; font: 500 14px/18px 'Libre Franklin', Arial, sans-serif; letter-spacing: 0; color: var(--muted); white-space: nowrap; }
  h2 b { display: block; font: 460 30px/32px Newsreader, Georgia, serif; color: var(--ink); }
  h2 small { font-size: 18px; color: var(--muted); }
  h2.leftOnly { text-align: right; transform: translateX(-100%); } h2.shared { text-align: center; transform: translateX(-50%); }
  button { position: absolute; padding: 0; border: 0; background: none; font: 500 var(--outer)/22px 'Libre Franklin', Arial, sans-serif; white-space: nowrap; transform: translateY(-50%); }
  button.shared { font: 450 var(--shared)/34px Newsreader, Georgia, serif; }
  button { transition: opacity 0.15s; }
  button.unmatched { opacity: 0.3; }
  button.lit { opacity: 1; color: var(--red); }
  button[aria-pressed='true'] { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 5px; }
  button:focus-visible { outline-color: var(--red); outline-offset: 1px; }
  @media (prefers-reduced-motion: reduce) { .line, button { transition: none; } }
</style>
