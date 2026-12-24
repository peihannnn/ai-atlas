<script>
  // One relationship: what this company put in, when, and how we know. Everything is in reading order; nothing is fixed over it.
  import { kindOf, tieOf } from './lib/atlas.js'
  import { FILTERS, claimOf, firstOf, readLink, sameAs, sourcesOf } from './lib/explore.js'
  import { shortName } from './lib/world.js'
  // preview: this link belongs to another view than the one on the map. back: the link the map is still showing.
  let { atlas, evidence, focus, pair, link, record, group, preview, back, phone, mapped, onlook, onunlook, onplace, onrecord, onclose, onexplore } = $props()
  const list = $derived(readLink(atlas, evidence, link)), found = $derived(record ? list.find((r) => r.key === record) : null)
  const now = $derived(found ?? firstOf(list) ?? list[0]), item = $derived(now.e), money = $derived(now.figures)
  const investor = $derived(shortName(atlas.byId.get(link.from))), other = $derived(shortName(pair.company)), cash = $derived(link.type === 'investment')
  const twins = $derived(sameAs(list, now)), sources = $derived(sourcesOf(item))
  // A long history is easier to read in years.
  const years = $derived(list.length > 4 ? [...Map.groupBy(list, (r) => r.year ?? 'No date')] : [[null, list]])
  const noun = (l) => kindOf(l).toLowerCase() + (pair.links.filter((m) => m.type === l.type).length > 1 ? ` by ${shortName(atlas.byId.get(l.from))}` : '')
  const ALSO = { partnership: 'a business partner', supply: 'tied by chips and cloud', acquisition: 'tied by an acquisition', ownership: 'tied by ownership', people: 'tied by shared people', rival: 'a rival', legal: 'in a lawsuit', investment: 'tied by an investment' }
  const view = (g) => FILTERS.find((f) => f.id === g).name
  const names = (rs) => new Intl.ListFormat('en').format([...new Set(rs.map((r) => r.brief ?? 'undated'))])
  // Copying can be refused, so the address can always be selected by hand.
  let copied = $state(null)
  $effect(() => { void link; void item; copied = null })
  async function copy() { try { await navigator.clipboard.writeText(location.href); copied = 'yes' } catch { copied = 'no' } }
</script>

{#snippet arrow()}<svg viewBox="0 0 20 12" aria-hidden="true"><path d="M0 6h18M13 1l5 5-5 5" /></svg>{/snippet}
{#snippet out()}<svg class="out" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 12 12 2M5 2h7v7" /></svg>{/snippet}

<section class="inspector" aria-labelledby="claim">
  {#if !phone}<div class="lid"><p class="eyebrow">{preview ? 'Preview' : 'Selected relationship'}</p><button class="close" aria-label="Close this relationship" onclick={onclose}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" /></svg></button></div>{/if}
  {#if preview}
    <div class="aside">
      <p>{back ? `${mapped ? 'The map still shows' : 'You came from'} “${claimOf(atlas, back)}”.` : `This belongs to ${view(group)}, not to the view you are in.`}</p>
      <p>{#if back}<button class="link" onclick={onunlook}>Back to the {noun(back)}</button>{/if}<button class="link" onclick={onplace}>{mapped ? `Show ${noun(link)} on map` : `Show in ${view(group)}`}{@render arrow()}</button></p>
    </div>
  {/if}
  <h2 id="claim" tabindex="-1">{claimOf(atlas, link)}</h2>
  {#if record && !found}<p class="notice" role="status">The record in this link is no longer in our data. This is the latest one we have for the same relationship.</p>{/if}
  <p class="when"><b>{now.date ?? 'Date not recorded'}</b><span>{now.what ?? `${kindOf(link)} record`}</span></p>
  {#if !now.dated && now.date}<p class="status">This is the date of the report. It doesn’t say when it happened.</p>{/if}
  {#if item.reported}<p class="status">Press report, not confirmed by the companies.</p>{/if}

  {#if cash}
    <dl>
      <div class="first"><dt>{investor}’s contribution</dt><dd>{now.share}</dd></div>
      {#if money?.total}<div><dt>Total raised in the round</dt><dd>{money.total}</dd></div>{/if}
      {#if money?.valuation}<div><dt>Company valuation</dt><dd>{money.valuation}</dd></div>{/if}
    </dl>
    {#if twins.same.length}<p class="status">The {names([now, ...twins.same])} records describe one investment, so we count it once.</p>{/if}
    {#if twins.unsure.length}<p class="notice">This may be the same investment as the {names(twins.unsure)} {twins.unsure.length > 1 ? 'records' : 'record'}: they share a source or a sum. We haven’t confirmed it, so don’t add them up.</p>{/if}
  {/if}

  <h3>{kindOf(link)} evidence</h3>
  {#each years as [year, some] (year)}
    {#if year}<h4>{year}</h4>{/if}
    <ul class="records">{#each some as r (r.key)}{@const s = sourcesOf(r.e)}
      <li class={[r === now && 'on']}>
        {#if list.length > 1}<div class="pick"><button aria-pressed={r === now} onclick={() => onrecord(r.e)}><b>{r.brief ?? 'No date'}</b><span class={[!r.what && 'words']}>{r.what ?? r.e.quote ?? r.e.note}{cash && /\d/.test(r.share) ? `, ${r.share}` : ''}</span></button>
          {#if r !== now}<a href={s[0].url} target="_blank" rel="noreferrer" aria-label="Open the source, {s[0].name}">{@render out()}</a>{/if}</div>{/if}
        {#if r === now}<div class="proof">
          {#if item.quote}<blockquote>“{item.quote}”</blockquote>{:else}<p class="note">{item.note}.</p>{/if}
          <ul class="sources">{#each sources as x (x.url)}<li><a href={x.url} target="_blank" rel="noreferrer">{x.name}{@render out()}</a>{#if x.date}<span>Published {x.date}{x.gives ? `. Source for ${x.gives}.` : ''}</span>{/if}</li>{/each}</ul>
          {#if item.quote && !item.cited.length}<p class="status">Wikipedia gives no outside source for this sentence.</p>{/if}
        </div>{/if}
      </li>{/each}</ul>
  {/each}

  {#if !preview}{#each pair.links.filter((l) => l !== link) as l (l.type + l.from)}
    <p class="also"><span>Also {ALSO[l.type]}</span><button class="link" onclick={() => onlook(l)}>{tieOf(l, focus.id) === group ? 'View' : 'Preview'} {noun(l)}{@render arrow()}</button></p>
  {/each}{/if}

  <div class="acts">
    <button class="go" onclick={onexplore}>Explore {other}{@render arrow()}</button>
    <p><button class="link" onclick={copy}>{copied === 'yes' ? 'Link copied' : 'Copy relationship link'}</button><a class="link" href="#/company/{focus.id}/{pair.id}/{group}">View in profile</a></p>
    <span class="sr" role="status">{copied === 'yes' ? 'Link copied' : ''}</span>
    {#if copied === 'no'}<label class="by-hand">Copy this address<input readonly value={location.href} onfocus={(e) => e.currentTarget.select()} {@attach (el) => { el.focus() }} /></label>{/if}
  </div>
</section>

<style>
  .inspector { min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 32px 20px; background: var(--sheet); }
  .lid { position: sticky; z-index: 1; top: 0; display: flex; align-items: center; justify-content: space-between; margin-right: -12px; padding: 12px 0 4px; background: var(--sheet); }
  .close { display: grid; place-items: center; width: 44px; height: 44px; border: 0; background: none; }
  .close svg { width: 19px; fill: none; stroke: currentColor; stroke-width: 2; }
  .close:hover { color: var(--red); }
  h2 { margin: 4px 0 10px; font: 400 32px/1.14 var(--serif); letter-spacing: -0.01em; outline: none; overflow-wrap: break-word; }
  .aside { margin: 4px 0 14px; padding: 10px 14px; border: 1px dashed var(--muted); font-size: 15px; }
  .aside p + p { display: flex; flex-wrap: wrap; gap: 0 20px; }
  .when { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; }
  .when b { font: 400 21px/1.35 var(--serif); }
  .when span { color: var(--muted); }
  dl { margin-top: 12px; border-top: 1px solid var(--rule); }
  dl div { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; padding: 9px 0; border-bottom: 1px solid var(--rule); }
  dt { color: var(--muted); }
  dd { font-weight: 700; text-align: right; }
  .first dt { font-weight: 600; color: var(--ink); }
  .first dd { font-size: 21px; line-height: 1.2; }
  h3 { margin-top: 24px; font: 400 21px/1.3 var(--serif); letter-spacing: 0; }
  h4 { margin-top: 12px; font-size: 14px; color: var(--muted); }
  .records > li { border-bottom: 1px solid var(--rule); }
  .records > li.on:not(:only-child) { box-shadow: -12px 0 var(--sheet), -15px 0 var(--red); }
  .pick { display: flex; }
  .pick button { display: flex; align-items: center; flex: 1; gap: 14px; min-width: 0; min-height: 44px; padding: 4px 0; border: 0; background: none; text-align: left; line-height: 1.3; }
  .pick b { flex: none; min-width: 74px; }
  .pick span { min-width: 0; }
  .pick .words { overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
  .pick button:hover b, .on .pick b { color: var(--red); }
  .on .pick b { text-decoration: underline; text-underline-offset: 4px; }
  .pick a { display: grid; place-items: center; flex: none; width: 44px; }
  .proof { padding: 4px 0 10px; }
  blockquote, .note { font-size: 16px; line-height: 1.5; text-wrap: pretty; }
  .sources { margin-top: 6px; }
  /* The date sits under the name, so a long name can wrap. */
  .sources li { padding: 2px 0; }
  .sources a { display: flex; align-items: center; min-height: 30px; font-weight: 600; text-decoration: none; overflow-wrap: anywhere; }
  .sources a:hover, .pick a:hover { color: var(--red); }
  .sources a:hover { text-decoration: underline; }
  .out { flex: none; width: 11px; margin-left: 8px; fill: none; stroke: currentColor; stroke-width: 1.4; }
  .sources span { display: block; font-size: 14px; color: var(--muted); }
  .status { margin-top: 8px; font-size: 14px; color: var(--muted); }
  .notice { margin: 12px 0; padding: 10px 14px; border-left: 3px solid var(--red); background: var(--paper); font-size: 15px; }
  .also { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 14px; min-height: 48px; border-bottom: 1px solid var(--rule); }
  .also span { font-weight: 600; }
  .acts { margin-top: 20px; }
  .go { display: flex; align-items: center; justify-content: center; gap: 14px; width: 100%; min-height: 48px; border: 0; border-radius: 4px; background: var(--ink); color: var(--sheet); font-weight: 600; }
  .go:hover { background: var(--red); }
  .go svg, .link svg { width: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; }
  .acts p { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; margin-top: 4px; }
  .link { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; padding: 0; border: 0; background: none; color: var(--red); font-size: 15px; font-weight: 600; text-align: left; text-decoration: none; }
  .link:hover { text-decoration: underline; }
  .by-hand { display: block; font-size: 14px; }
  .by-hand input { width: 100%; height: 40px; margin-top: 4px; padding: 0 10px; border: 1px solid var(--rule); background: var(--paper); }
  @media (max-width: 899px) { .inspector { overflow: visible; min-height: calc(100dvh - var(--bar) - 58px); padding: 14px 20px calc(20px + env(safe-area-inset-bottom)); } h2 { margin-top: 0; font-size: 26px; } .sources a { min-height: 44px; } .sources span { margin-top: -8px; } }
</style>
