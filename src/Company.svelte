<script>
  // One company, one question: who is it tied to, and how do we know?
  // Names are on the left. Choosing one shows its proof on the right; on a phone, under the name.
  import { onMount, tick } from 'svelte'
  import { TIES, describe, kindOf, money, neighbours, tieOf } from './lib/atlas.js'
  import { PICKS, proofOf } from './lib/journey.js'
  import { shortName } from './lib/world.js'
  import { KINDS, creatures } from './lib/creatures.js'
  import Quote from './Quote.svelte'
  import Trend from './Trend.svelte'
  // chosen is the other company and part the kind of tie, from the address, so a link can share one piece of proof.
  // #/company/nvidia/backs opens one whole list instead.
  let { atlas, company, evidence, chosen, part = null } = $props()
  const FEW = 12
  let width = $state(innerWidth), open = $state({})
  const at = $derived(part ?? (chosen === 'investors' ? 'funded' : chosen === 'backs' ? 'backs' : null))
  const narrow = $derived(width < 960), name = $derived(shortName(company))
  const links = $derived(atlas.linksOf.get(company.id))
  const groups = $derived(TIES.map((t) => ({ ...t, list: neighbours(atlas, company.id, links.filter((l) => tieOf(l, company.id) === t.id)).sort((a, b) => b.company.degree - a.company.degree || a.company.name.localeCompare(b.company.name)) })).filter((g) => g.list.length))
  const count = (id) => groups.find((g) => g.id === id)?.list.length ?? 0
  const known = $derived(neighbours(atlas, company.id))
  // A wide screen always has some proof on show, starting with the first name.
  const other = $derived(known.find((n) => n.company.id === chosen) ?? (narrow ? null : known.find((n) => n.company.id === (groups.find((g) => g.id === at) ?? groups[0])?.list[0].company.id)) ?? null)
  const where = $derived(other && (groups.find((g) => g.id === at && g.list.includes(g.list.find((n) => n.company === other.company))) ?? groups.find((g) => g.list.some((n) => n.company === other.company)))?.id)
  const shown = (g) => (open[g.id] || (!part && at === g.id) || g.list.findIndex((n) => n.company === other?.company) >= FEW ? g.list : g.list.slice(0, FEW))
  const small = (g, n) => (['funded', 'backs'].includes(g.id) ? (n.company.group === 'Investors' ? 'Investor' : KINDS[n.company.group].label) : [...new Set(n.links.map(kindOf))].join(', '))
  function choose(g, id) { location.replace(narrow && other?.company.id === id && where === g.id ? `#/company/${company.id}` : `#/company/${company.id}/${id}/${g.id}`) }
  function jump(e, id) { e.preventDefault(); const el = document.getElementById(`tie-${id}`); el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }) }

  onMount(() => { if (!part && at) document.getElementById(`tie-${at}`)?.scrollIntoView() })

  const place = $derived([[company.city, company.country].filter(Boolean).join(', '), company.founded && `founded ${company.founded}`].filter(Boolean).join(', '))
  const about = $derived(company.description && `${company.description[0].toUpperCase()}${company.description.slice(1)}.`)
  const series = $derived(atlas.series[company.id]), value = $derived(series?.valuation?.at(-1)), round = $derived(atlas.rounds[company.id])
  const month = (d) => new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const trends = $derived([['Valuation', series?.valuation], ['Estimated annualized revenue', series?.revenue, 'The pace at that date, scaled to a full year. Not what it earned in a calendar year.']].filter(([, p]) => p?.length > 1))
  // "Undisclosed" mid-sentence loses its capital; "$35B" and "CNY 5B" keep theirs.
  const soft = (s) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`
</script>

<svelte:window bind:innerWidth={width} />

{#snippet proof()}
  {#each other.links.toSorted((a, b) => (tieOf(b, company.id) === where) - (tieOf(a, company.id) === where)) as l (l.type + l.from)}
    {@const p = proofOf(evidence, l)}
    <div class="tie-proof">
      <h3>{describe(atlas, l)}</h3>
      {#if p.quote}<blockquote>“{p.quote}”</blockquote>{:else}<p class="note">{p.note}.</p>{/if}
      <p class="from">{p.reported ? 'Press report' : 'Source'}: {#each p.sources as s, i (s.url)}{i ? ', citing ' : ''}<a href={s.url} target="_blank" rel="noreferrer">{s.text}</a>{/each}{p.alone ? ' (no outside source given)' : ''}</p>
      {#if l.evidence.length > 1}<details><summary>All {l.evidence.length} pieces of evidence</summary>{#each l.evidence as i (i)}<Quote item={evidence[i]} companies={[company, other.company]} />{/each}</details>{/if}
    </div>
  {/each}
  <p class="next"><a class="solid" href="#/company/{other.company.id}">Open {shortName(other.company)}</a></p>
{/snippet}

<main class="company">
  <section class="top-line">
    <div>
      <p class="quiet">{KINDS[company.group].label}{place ? `, ${place}` : ''}</p>
      <h1 style:--letters={Math.max(7, ...name.split(' ').map((w) => w.length))}>{name}</h1>
      {#if count('funded')}<p class="answer"><strong>{many(count('funded'), 'investor', 'investors')} on record.</strong> A stake is not control.</p>
      {:else if count('backs')}<p class="answer"><strong>Invested in {many(count('backs'), 'company', 'companies')} here.</strong> A stake is not control.</p>
      {:else if known.length}<p class="answer">No investors on record, but {many(known.length, 'other tie', 'other ties')} with a source.</p>{/if}
      {#if about}<p class="about">{about}</p>{/if}
      {#if value}<p class="about">Valued at {money(value.value)} in {month(value.date)}. <a href={value.source} target="_blank" rel="noreferrer">Source</a></p>
      {:else if round}<p class="about">{round.round}: raised {soft(round.total)}, valuation {soft(round.valuation)}. <a href={round.source} target="_blank" rel="noreferrer">Source</a></p>{/if}
    </div>
    <div class="portrait" aria-hidden="true"><img src={creatures(atlas).get(company.id).src} alt="" /></div>
  </section>

  {#if !known.length}
    <p class="empty">We found no sourced link between {name} and another company. That means no sentence was found, not that there is no relationship.</p>
  {:else}
    {#if groups.length > 1}<p class="quiet total">{known.length} connections in all. One company can be in more than one group.</p>{/if}
    <nav class="jumps" aria-label="Kinds of tie">{#each groups as g (g.id)}<a href="#tie-{g.id}" class={[g.money && 'paid']} onclick={(e) => jump(e, g.id)}>{g.name} <b>{g.list.length}</b></a>{/each}</nav>
    <div class="columns">
      <div>
        {#each groups as g (g.id)}
          <section class={['ties', g.money && 'paid']} id="tie-{g.id}" tabindex="-1" aria-labelledby="name-{g.id}">
            <h2 id="name-{g.id}">{g.name}</h2><p class="quiet">{g.note}</p>
            <ul>{#each shown(g) as n (n.company.id)}{@const on = other?.company === n.company && where === g.id}
              <li class={[on && 'on']}><button aria-pressed={narrow ? undefined : on} aria-expanded={narrow ? on : undefined} onclick={() => choose(g, n.company.id)}><span>{shortName(n.company)}</span><small>{small(g, n)}</small></button>
                {#if narrow && on}<div class="under">{@render proof()}</div>{/if}</li>
            {/each}</ul>
            {#if shown(g).length < g.list.length}<button class="more" onclick={async (e) => { const list = e.currentTarget.previousElementSibling; open[g.id] = true; await tick(); list.children[FEW]?.firstElementChild.focus({ preventScroll: true }) }}>Show all {g.list.length}</button>{/if}
          </section>
        {/each}
      </div>
      {#if !narrow && other}<section class="beside" aria-label="Proof" aria-live="polite">{@render proof()}</section>{/if}
    </div>
  {/if}

  {#if trends.length}<section class="numbers"><h2>{name} in numbers</h2><div>{#each trends as [title, points, note] (title)}<Trend {title} {points} {note} />{/each}</div></section>{/if}

  <section class="onward">
    <h2>Keep going</h2>
    <p><a class="solid" href="#/sea{known.length ? `/${company.id}` : ''}">{known.length ? `See ${name} on the map` : 'Explore the map'}</a>{#if PICKS.includes(company.id)}<a href="#/who/{company.id}">See {name} on the octopus</a>{/if}{#if company.wiki}<a href={company.wiki} target="_blank" rel="noreferrer">Read about {name} on Wikipedia</a>{/if}</p>
  </section>
</main>

<style>
  .company { max-width: 1320px; margin: 0 auto; padding: 0 32px 72px; }
  .top-line { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); min-height: 330px; }
  /* The same creature as on the map. */
  .portrait { display: grid; place-items: center; padding: 24px 0; }
  .portrait img { max-width: 78%; max-height: 330px; }
  .top-line > div:first-child { padding: 44px 0 36px; }
  h1 { margin: 10px 0 16px -0.04em; font-size: clamp(44px, calc(58vw / var(--letters)), 112px); font-weight: 900; line-height: 0.95; letter-spacing: -0.04em; }
  .answer { font-size: 20px; line-height: 1.4; }
  .answer strong { margin-right: 0.25em; font-size: 1.35em; font-weight: 650; letter-spacing: -0.025em; color: var(--money); }
  .about { max-width: 52ch; margin-top: 8px; color: var(--muted); }

  .total { margin-bottom: 12px; }
  .jumps { position: sticky; top: var(--bar); z-index: 3; display: flex; gap: 28px; padding: 14px 0; border-block: 1px solid var(--rule); background: var(--paper); }
  .jumps a { font-weight: 600; text-decoration: none; white-space: nowrap; }
  .jumps b { margin-left: 3px; font-weight: 400; color: var(--muted); }
  .jumps a.paid b { color: var(--money); }

  .columns { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 64px; align-items: start; }
  .ties { padding-top: 40px; scroll-margin-top: calc(var(--bar) + 40px); outline: none; }
  h2 { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; }
  .ties ul { display: grid; grid-template-columns: 1fr 1fr; column-gap: 24px; margin-top: 14px; border-top: 1px solid var(--rule); }
  .ties li { min-width: 0; border-bottom: 1px solid var(--rule); }
  .ties li button { display: block; width: 100%; padding: 9px 10px 10px; border: 0; background: none; text-align: left; line-height: 1.3; }
  .ties li span { display: block; font-size: 17px; font-weight: 600; }
  .ties.paid li span { color: var(--money); }
  .ties small { display: block; font-size: 13px; color: var(--muted); }
  .ties li button:hover { background: var(--soft); }
  .ties li.on > button { background: var(--ink); }
  .ties.paid li.on > button { background: var(--money); }
  .ties li.on > button :is(span, small) { color: var(--paper); }
  .more { margin-top: 14px; padding: 9px 16px; border: 1px solid var(--edge); border-radius: 2px; background: none; font-size: 15px; }
  .more:hover { border-color: var(--ink); }

  .beside { position: sticky; top: calc(var(--bar) + 56px); max-height: calc(100vh - var(--bar) - 72px); margin-top: 40px; overflow-y: auto; }
  .tie-proof + .tie-proof { margin-top: 26px; padding-top: 24px; border-top: 1px solid var(--rule); }
  .tie-proof h3 { font-size: 20px; }
  .tie-proof > blockquote, .tie-proof > .note { margin-top: 10px; font-size: 22px; line-height: 1.4; letter-spacing: -0.01em; text-wrap: pretty; }
  .from { margin-top: 12px; font-size: 14px; color: var(--muted); }
  .from a { color: var(--ink); }
  details { margin-top: 10px; color: var(--muted); }
  details :global(figure) { padding: 10px 0; border-top: 1px solid var(--rule); color: var(--ink); }
  .next { margin-top: 22px; }

  .empty { max-width: 58ch; font-size: 20px; }
  .numbers, .onward { margin-top: 72px; padding-top: 28px; border-top: 1px solid var(--rule); }
  .numbers > div { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 32px 64px; margin-top: 18px; }
  .onward p { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 28px; margin-top: 18px; }

  @media (max-width: 959px) {
    .company { padding: 0 16px 48px; }
    .top-line { display: block; min-height: 0; }
    .portrait { display: none; }
    .top-line > div:first-child { padding: 26px 0 24px; }
    h1 { font-size: clamp(40px, calc(150vw / var(--letters)), 84px); }
    .jumps { position: static; flex-wrap: wrap; gap: 8px 22px; }
    .columns { display: block; }
    .ties { padding-top: 32px; scroll-margin-top: 110px; }
    .ties ul { grid-template-columns: 1fr; }
    .under { padding: 16px 10px 22px; }
    .tie-proof > blockquote, .tie-proof > .note { font-size: 18px; }
    }
</style>
