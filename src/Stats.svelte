<script>
  import { money, topInvestors } from './lib/atlas.js'
  let { atlas } = $props()
  const s = $derived(atlas.stats), n = (x) => x.toLocaleString('en-US')
  const linked = $derived(atlas.companies.toSorted((a, b) => b.degree - a.degree).slice(0, 15).map((c) => ({ company: c, value: c.degree })))
  const valued = $derived(Object.entries(atlas.series).filter(([, x]) => x.valuation?.length).map(([id, x]) => ({ company: atlas.byId.get(id), value: x.valuation.at(-1).value, date: x.valuation.at(-1).date.slice(0, 7), source: x.valuation.at(-1).source })).sort((a, b) => b.value - a.value))
</script>

{#snippet board(title, note, list, show)}
  <section>
    <h2>{title}</h2><p class="small">{note}</p>
    <ol>{#each list as x, i (x.company.id)}
      <li><span class="small">{String(i + 1).padStart(2, '0')}</span><div>
        <p><a href="#/company/{x.company.id}">{x.company.name}</a> <small class="small">{x.date ?? x.company.group}</small>
          {#if x.source}<a class="small value" href={x.source} target="_blank" rel="noreferrer" aria-label="{show(x.value)}, open source">{show(x.value)}</a>{:else}<span class="small value">{show(x.value)}</span>{/if}</p>
        <div class="bar"><i style="width:{(x.value / list[0].value) * 100}%"></i></div></div></li>
    {/each}</ol>
  </section>
{/snippet}

<main class="page wide">
  <h1>The best connected</h1>
  <p class="lead">Which AI companies and investors keep turning up in each other's stories.</p>
  <dl class="tiles">
    {#each [[s.linked, 'linked companies'], [s.pairs, 'linked pairs'], [s.quotes, 'quotes'], [s.sentences, 'sentences read']] as [v, k]}<div><dd>{n(v)}</dd><dt class="small">{k}</dt></div>{/each}
  </dl>
  <div class="boards">
    {@render board('Most linked', 'by number of companies linked to them', linked, n)}
    {@render board('Busiest investors', 'by number of companies here they backed', topInvestors(atlas), n)}
    {@render board('Highest valuations', 'latest figure collected, from Epoch AI', valued, money)}
  </div>
</main>
