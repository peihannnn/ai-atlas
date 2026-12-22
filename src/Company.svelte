<script>
  import { describe, evidenceDate, neighbours } from './lib/atlas.js'
  import Quote from './Quote.svelte'
  import Trend from './Trend.svelte'
  let { atlas, company, links, evidence } = $props()
  let shown = $state(12)
  const all = $derived(neighbours(atlas, company.id))
  const list = $derived(neighbours(atlas, company.id, links))
  const series = $derived(atlas.series[company.id])
  const round = $derived(atlas.rounds[company.id])
  const facts = $derived([company.founded && `Founded ${company.founded}`, [company.city, company.country].filter(Boolean).join(', ')].filter(Boolean).join(' in '))
  const best = (l) => l.evidence.map((i) => evidence[i]).toSorted((a, b) => !!b.quote - !!a.quote || evidenceDate(b) - evidenceDate(a))
</script>

<a class="back" href="#/">Back to overview</a>
<h2>{company.name}</h2>
{#if company.description}<p>{company.description[0].toUpperCase() + company.description.slice(1)}</p>{/if}
<p class="quiet">{facts}{#if company.founders.length}. Founders: {company.founders.slice(0, 5).join(', ')}{/if}</p>

{#if series?.valuation?.length > 1}<Trend title="Valuation" points={series.valuation} />{/if}
{#if series?.revenue?.length > 1}<Trend title="Yearly revenue rate" points={series.revenue} />{/if}
{#if round}<p class="quiet round">{round.round}: raised {round.total.toLowerCase()}, valuation {round.valuation.toLowerCase()}. {round.note} <a href={round.source} target="_blank" rel="noreferrer">Source</a></p>{/if}

{#if !all.length}
  <p class="round">No sourced link to another company in this database yet.</p>
{:else}
  <h3>Linked to {list.length} {list.length === 1 ? 'company' : 'companies'}</h3>
  {#if list.length < all.length}<p class="quiet">{all.length - list.length} more are hidden by the filters above the map.</p>{/if}
  {#each list.slice(0, shown) as n (n.company.id)}
    <section class="link">
      <h4><a href="#/company/{n.company.id}">{n.company.name}</a></h4>
      {#each n.links as l (l.type + l.from)}
        {@const items = best(l)}
        <p class="says">{describe(atlas, l)}</p>
        {#if items.length && items[0]}
          <Quote item={items[0]} companies={[company, n.company]} />
          {#if items.length > 1}
            <details><summary>{items.length - 1} more {items.length === 2 ? 'source' : 'sources'}</summary>
              {#each items.slice(1) as item}<Quote {item} companies={[company, n.company]} />{/each}
            </details>
          {/if}
        {/if}
      {/each}
    </section>
  {/each}
  {#if list.length > shown}<button class="more" onclick={() => (shown += 20)}>Show {Math.min(20, list.length - shown)} more</button>{/if}
{/if}
{#if company.wiki}<p class="quiet round"><a href={company.wiki} target="_blank" rel="noreferrer">Wikipedia article used</a></p>{/if}
