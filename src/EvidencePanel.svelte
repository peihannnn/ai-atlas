<script lang="ts">
  // The evidence for one investor, one side per company. It sits over the foot of the drawing, which stays where it was.
  import { tick } from 'svelte'
  import EvidenceRecords from './EvidenceRecords.svelte'
  import { briefer, type Figure, type Proof } from './lib/proof.ts'
  interface Side { id: string; name: string; proof: Proof | null }
  interface Props { investor: string; sides: Side[]; sources: 'loading' | 'failed' | 'ready'; compact: boolean; room: number; expanded: boolean; onexpand: () => void; onrecord: (side: number, key: string) => void; onclose: (e: MouseEvent) => void }
  let { investor, sides, sources, compact, room, expanded, onexpand, onrecord, onclose }: Props = $props()
  const known = $derived(sides.filter((s) => s.proof))
  // Passages are numbered through both sides, so a reference in the summary can only mean one of them.
  const firsts = $derived([1, 1 + (sides[0]?.proof?.passages.length ?? 0)])
  let panel = $state<HTMLElement>(), open = $state([false, false])
  // Goes to the passage a reference stands for. Only the panel scrolls, never the page behind it.
  async function follow(side: number, n: number) {
    open[side] = true
    await tick()
    const passage = panel?.querySelector<HTMLElement>(`[data-ref="${n}"]`), title = panel?.querySelector('.title')
    if (!panel || !passage || !title) return
    panel.scrollTop += passage.getBoundingClientRect().top - title.getBoundingClientRect().bottom - 8
    passage.focus({ preventScroll: true })
  }
</script>

{#snippet unknown(company: string)}<p class="why">No source here says {investor} invested in {company}. That is a gap in our records, not proof that it didn’t.</p>{/snippet}
{#snippet ref(side: number, passage: number, by: string)}{@const n = firsts[side]! + passage}<button class="ref" title={by} aria-label="Source {n}: {by}" onclick={() => follow(side, n)}>{n}</button>{/snippet}
{#snippet part(p: Proof, side: number)}
  {#if p.contribution}{@const c = p.contribution}<span class="figure"><b class="amount">{c.value}</b>{@render ref(side, c.passage, c.by)}</span>{#if c.condition || c.reported}<span class="terms">{[c.condition, c.reported && 'press report'].filter(Boolean).join(', ')}</span>{/if}
  {:else if p.gap}<span class="missing">{p.gap.label}</span>{#if !compact}<small>{p.gap.why}</small>{/if}{/if}
{/snippet}
{#snippet when(p: Proof)}{#if p.date}<b>{compact ? briefer(p.date) : p.date}</b>{#if p.dateNote}<small>{p.dateNote}</small>{/if}{:else}<span class="missing">Not recorded</span>{/if}{/snippet}
{#snippet sum(f: Figure | null, side: number)}{#if f}<span class="figure"><b>{f.value}</b>{@render ref(side, f.passage, f.by)}</span>{#if f.reported}<span class="terms">press report</span>{/if}{:else}<span class="missing">Not stated</span>{/if}{/snippet}

<section class={['evidence-panel', expanded && 'expanded']} bind:this={panel} style:--room="{room}px" aria-labelledby="evidence-title">
  <div class="title">
    <h2 id="evidence-title" tabindex="-1">{investor}</h2>
    {#if !compact && known.length}<p>{known.length === 2 ? 'invested in both' : `recorded only for ${known[0]?.name}`}</p>{/if}
    <button class="size" aria-expanded={expanded} onclick={onexpand}>{expanded ? 'Collapse' : 'Expand'}</button><button onclick={onclose}>Close</button>
  </div>
  {#if sources === 'loading'}<p class="why" role="status">Opening the sources…</p>
  {:else if sources === 'failed'}<p class="missing">The sources didn’t load.</p><p class="why">The connections above are complete. Only the evidence is missing.</p><button class="again" onclick={() => location.reload()}>Reload the page</button>
  {:else if compact}
    <!-- The summary is a real table, so a screen reader can say which company a figure belongs to. -->
    <table>
      <thead><tr><td></td>{#each sides as s (s.id)}<th scope="col">{s.name}</th>{/each}</tr></thead>
      <tbody>{#each ['Contribution', 'Date', 'Round size', 'Valuation'] as row, i (row)}
        <tr><th scope="row">{row}</th>{#each sides as s, side (s.id)}
          {#if s.proof}<td>{#if i === 0}{@render part(s.proof, side)}{:else if i === 1}{@render when(s.proof)}{:else}{@render sum(i === 2 ? s.proof.round : s.proof.valuation, side)}{/if}</td>
          {:else if i === 0}<td rowspan="4"><span class="missing">No record found</span></td>{/if}{/each}</tr>{/each}</tbody>
    </table>
    {#each sides as s (s.id)}{#if !s.proof}<div class="unknown">{@render unknown(s.name)}</div>{/if}{/each}
    {#each sides as s, i (s.id)}{#if s.proof}
      <details bind:open={open[i]}><summary>{s.name} evidence <span>{s.proof.records.length} {s.proof.records.length === 1 ? 'record' : 'records'}</span></summary>
        {#if s.proof.gap}<p class="why">{s.proof.gap.label}: {s.proof.gap.why}</p>{/if}
        <EvidenceRecords proof={s.proof} company={s.name} first={firsts[i]!} onrecord={(key) => onrecord(i, key)} /></details>{/if}{/each}
  {:else}
    <div class="sides">{#each sides as s, i (s.id)}
      <section aria-label="{investor} and {s.name}">
        <h3>{s.name}</h3>
        {#if s.proof}
          <dl class="main-figures"><div><dt>{investor}’s contribution</dt><dd>{@render part(s.proof, i)}</dd></div><div class="date"><dt>Date</dt><dd>{@render when(s.proof)}</dd></div></dl>
          <dl><div><dt>Round size</dt><dd>{@render sum(s.proof.round, i)}</dd></div><div><dt>Valuation</dt><dd>{@render sum(s.proof.valuation, i)}</dd></div></dl>
          <div class="records"><EvidenceRecords proof={s.proof} company={s.name} first={firsts[i]!} onrecord={(key) => onrecord(i, key)} /></div>
        {:else}<div class="no-record"><p class="missing">No record found</p>{@render unknown(s.name)}</div>{/if}
      </section>{/each}</div>
  {/if}
</section>

<style>
  /* Half the window, or most of it when expanded. The strip left above always has room for the chosen name and its line. */
  .evidence-panel { height: 50dvh; overflow-y: auto; overscroll-behavior: contain; margin: 0 calc((100% - var(--room)) / 2); padding: 0 calc((var(--room) - 100%) / 2) 28px; background: var(--sheet); border-top: 2px solid var(--ink); }
  .evidence-panel.expanded { height: max(50dvh, calc(100dvh - var(--bar) - 132px)); }
  .title { position: sticky; z-index: 1; top: 0; display: flex; align-items: baseline; gap: 14px; padding: 12px 0 8px; background: var(--sheet); }
  h2 { font: 460 30px/36px Newsreader, Georgia, serif; letter-spacing: -0.01em; outline: none; } .title p { color: var(--muted); }
  .title .size { margin-left: auto; } .title .size + button { margin-left: 12px; }
  .title button, .again { min-height: 44px; padding: 0; border: 0; background: none; font-weight: 600; color: var(--red); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; } .title button:hover { text-decoration-thickness: 2px; }
  /* Both companies share one set of rows, so a figure always sits level with the same figure opposite. */
  .sides { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: repeat(4, auto); column-gap: 72px; }
  .sides section { display: grid; grid-template-rows: subgrid; grid-row: span 4; align-content: start; min-width: 0; }
  h3 { padding: 4px 0 8px; border-bottom: 1px solid var(--ink); font: 480 21px/26px Newsreader, Georgia, serif; letter-spacing: 0; }
  .no-record { padding: 10px 0; } dt { margin-bottom: 2px; font-size: 14px; line-height: 20px; color: var(--muted); }
  .amount + .ref { top: -1em; }
  .amount { font: 460 38px/42px Newsreader, Georgia, serif; font-variant-numeric: lining-nums; letter-spacing: -0.02em; }
  small, .terms { font-size: 14px; line-height: 20px; color: var(--muted); } small { display: block; } .figure { white-space: nowrap; } .terms { display: inline-block; margin-left: 10px; }
  .ref { position: relative; top: -0.4em; margin-left: 5px; padding: 0 1px; border: 0; background: none; font: 600 14px/1 'Libre Franklin', Arial, sans-serif; color: var(--red); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; } .ref:hover { text-decoration-thickness: 2px; } .ref::after { content: ''; position: absolute; inset: -9px -12px; }
  dl { display: grid; grid-template-columns: 1.25fr 1fr; gap: 20px; padding: 12px 0 13px; border-bottom: 1px solid var(--rule); } .date b { font: 460 24px/42px Newsreader, Georgia, serif; font-variant-numeric: lining-nums; } dd b, td b { font-weight: 600; } td b.amount { font-weight: 460; }
  .missing { font: italic 19px/26px Newsreader, Georgia, serif; color: var(--muted); } .no-record > .missing, .main-figures .missing { display: block; font-size: 25px; line-height: 42px; } dl:not(.main-figures) .missing { font-size: 17px; line-height: 24px; }
  .why { max-width: 46ch; font-size: 15px; line-height: 22px; color: var(--muted); }
  .records { padding-top: 10px; min-width: 0; }
  :focus-visible { outline-color: var(--red); }
  :global(.compact) {
    .evidence-panel { height: auto; max-height: 64dvh; padding-bottom: calc(20px + env(safe-area-inset-bottom)); }
    .evidence-panel.expanded { height: max(64dvh, calc(100dvh - var(--bar) - 104px)); max-height: none; } .title { gap: 10px; padding: 8px 0 6px; } .ref::after { inset: -12px -16px; } .terms { display: block; margin-left: 0; } h2 { font-size: 24px; line-height: 30px; }
  }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 15px; line-height: 21px; }
  .unknown { padding: 10px 0; border-bottom: 1px solid var(--rule); } thead td { width: 90px; } th, td { padding: 10px 6px 10px 0; text-align: left; vertical-align: top; border-bottom: 1px solid var(--rule); overflow-wrap: break-word; }
  thead > tr > * { border-color: var(--ink); } thead th { font: 480 19px/24px Newsreader, Georgia, serif; } tbody th { font-size: 14px; font-weight: 400; color: var(--muted); }
  td .amount + .ref { top: -0.6em; } td .amount { font-size: 26px; line-height: 28px; } td .missing { font-size: 17px; line-height: 22px; }
  details .why { margin-bottom: 8px; }
  details { border-bottom: 1px solid var(--rule); } summary { min-height: 48px; padding: 12px 0; font-weight: 600; cursor: pointer; } summary::marker { color: var(--red); } summary span { margin-left: 6px; font-weight: 400; color: var(--muted); }
</style>
