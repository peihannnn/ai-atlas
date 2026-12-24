<script lang="ts">
  // The records behind one side: which one is being read, and its words. Only a source's own words wear quotation marks.
  import { opening, type Proof } from './lib/proof.ts'
  // first: the number of this side's first passage. The summary's references use the same numbers.
  interface Props { proof: Proof; company: string; first: number; onrecord: (key: string) => void }
  let { proof, company, first, onrecord }: Props = $props()
  // Which long quotations the reader has opened, by record.
  let opened = $state<Record<string, boolean>>({})
  const KIND = { quotation: 'quotation', note: 'our note' }
</script>

{#if proof.records.length > 1}<div class="tabs-by-date" role="group" aria-label="{company} records, by date">
  {#each proof.records as r (r.key)}<button aria-pressed={r.key === proof.now} onclick={() => onrecord(r.key)}>{r.date}<small>{KIND[r.kind]}{r.sameRound ? ', same round' : ''}</small></button>{/each}
</div>{/if}
{#if proof.relation}<p class="relation">{proof.relation}</p>{/if}
{#each proof.passages as p, n (p.key)}
  {@const start = p.kind === 'quotation' ? opening(p.text) : null}
  <figure class={p.kind} data-ref={first + n} tabindex="-1">
    <p class="kind"><b>{first + n}</b> {p.kind === 'quotation' ? 'Quotation' : 'Our note'}, {p.date}</p>
    {#if p.kind === 'quotation'}<blockquote>“{start && !opened[p.key] ? start : p.text}”</blockquote>
      {#if start}<button class="more" aria-expanded={!!opened[p.key]} onclick={() => (opened[p.key] = !opened[p.key])}>{opened[p.key] ? 'Shorten quotation' : 'Show full quotation'}</button>{/if}
    {:else}<p class="words">{p.text}.</p>{/if}
    {#if p.reported}<p class="aside-note">Press report, not confirmed by the companies.</p>{/if}
    <figcaption>{#each p.sources as s, i (s.url)}<span>{i ? (p.kind === 'quotation' && i === 1 ? 'citing ' : 'and ') : p.kind === 'quotation' ? 'Quoted from ' : 'Written from '}<a href={s.url} target="_blank" rel="noreferrer">{s.name}<span class="sr"> (opens in a new tab)</span></a>{#if s.date}, {s.date}{/if}{#if s.gives}, for {s.gives}{/if}{#if p.kind === 'quotation' && !i && p.sources.length > 1},{/if}</span>{/each}{#if p.kind === 'quotation' && p.sources.length === 1}<span>Wikipedia gives no outside source for this sentence.</span>{/if}</figcaption>
  </figure>
{/each}
{#if proof.unsure.length}<p class="aside-note">This may be the same investment as the {new Intl.ListFormat('en').format(proof.unsure)} {proof.unsure.length > 1 ? 'records' : 'record'}. We haven’t confirmed it, so don’t add them up.</p>{/if}

<style>
  .tabs-by-date { display: flex; flex-wrap: wrap; gap: 0 22px; margin-bottom: 8px; }
  button { min-height: 44px; padding: 0; border: 0; background: none; font-size: 15px; font-weight: 600; line-height: 18px; text-align: left; } button:hover { color: var(--red); }
  button[aria-pressed='true'] { color: var(--red); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
  small { display: block; margin-top: 1px; font-size: 14px; font-weight: 400; color: var(--muted); } button small { display: block; text-decoration: none; }
  .relation { margin: 2px 0 8px; font-size: 14px; line-height: 20px; text-wrap: pretty; }
  figure { padding: 8px 0 14px; outline-offset: 4px; } figure:focus:not(:focus-visible) { outline: none; } figure:focus .kind { color: var(--ink); }
  .kind { margin-bottom: 2px; font-size: 14px; line-height: 20px; font-weight: 600; color: var(--muted); } .kind b { margin-right: 3px; color: var(--red); }
  blockquote { margin-top: 3px; font: 18px/26px Newsreader, Georgia, serif; text-wrap: pretty; }
  /* Set in the line, so the sources stay close to the words. */
  .quotation blockquote { display: inline; margin-right: 6px; } .more { min-height: 0; font-size: 14px; color: var(--red); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
  .words { margin-top: 3px; font-size: 15px; line-height: 22px; }
  figcaption { display: flex; flex-wrap: wrap; gap: 2px 6px; margin-top: 4px; font-size: 14px; line-height: 22px; color: var(--muted); }
  a { color: var(--ink); font-weight: 600; text-decoration-color: var(--red); overflow-wrap: anywhere; } a:hover { color: var(--red); }
  .aside-note { margin-top: 6px; font-size: 14px; line-height: 20px; color: var(--muted); }
  button:focus-visible, a:focus-visible, figure:focus-visible { outline-color: var(--red); }
  :global(.compact) .more { display: block; min-height: 44px; } :global(.compact) a { padding-block: 9px; } :global(.compact) figcaption { gap: 8px 6px; }
</style>
