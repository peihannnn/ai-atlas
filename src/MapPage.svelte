<script>
  import { LENSES, describe, findPath, neighbours, visibleLinks } from './lib/atlas.js'
  import Tile from './Tile.svelte'
  import Network from './Network.svelte'
  import Picker from './Picker.svelte'
  import Quote from './Quote.svelte'
  let { atlas, evidence, company = null, pair = null } = $props()
  let lens = $state('all'), region = $state('All'), start = $state(null), end = $state(null)
  $effect(() => { if (pair) [start, end] = pair })
  const go = () => { if (start && end && start !== end) location.hash = `#/path/${start}/${end}` }
  const path = $derived(pair ? findPath(atlas, ...pair) : null)
  const pathIds = $derived(path ? [pair[0], ...path.map((p) => p.to)] : [])
  const links = $derived(visibleLinks(atlas, pair ? {} : { lens, region }))
  const top = $derived(atlas.companies.toSorted((a, b) => b.degree - a.degree).slice(0, 6))
  const near = $derived(company ? neighbours(atlas, company.id, links) : [])
</script>

{#snippet row(c, note)}
  <li><a href="#/network/{c.id}"><Tile company={c} size={34} /><span><b>{c.name}</b><small class="small">{note}</small></span></a></li>
{/snippet}

<main class="network">
  <div class="canvas">
    <Network {atlas} {links} selectedId={company?.id} {pathIds} />
    {#if !pair}
      <div class="lenses" role="group" aria-label="Kind of link">
        {#each LENSES as l}<button aria-pressed={lens === l.id} onclick={() => (lens = l.id)}>{l.name}</button>{/each}
        <select bind:value={region} aria-label="Region">{#each ['All', 'US', 'China', 'Europe', 'Elsewhere'] as r}<option value={r}>{r === 'All' ? 'All regions' : r}</option>{/each}</select>
      </div>
    {/if}
  </div>
  <aside>
    {#if company}
      <p class="small row"><span>{company.group}</span><a href="#/network">Whole map</a></p>
      <div class="who"><Tile {company} size={56} /><div><h1>{company.name}</h1><p class="small">{[company.city ?? company.country, company.founded].filter(Boolean).join(' · ')}</p></div></div>
      <a class="solid" href="#/company/{company.id}">Open its page and quotes</a>
      <p class="small">{near.length} linked{near.length < company.degree ? ` of ${company.degree}, with these filters` : ''}</p>
      <ul class="rows">{#each near.slice(0, 40) as n (n.company.id)}{@render row(n.company, n.links.map((l) => describe(atlas, l)).join('. '))}{/each}</ul>
    {:else if pair}
      <p class="small row"><span>Connection</span><a href="#/network">Whole map</a></p>
    {:else}
      <h1>Pick a dot to see the company</h1>
      <p>Every dot is a company or investor, and every line is a link with a source. Bigger dots have more links.</p>
    {/if}
    {#if !company}
      <div class="ask">
        <span>How is</span><Picker {atlas} label="First company" value={start} onpick={(id) => { start = id; go() }} />
        <span>connected to</span><Picker {atlas} label="Second company" value={end} onpick={(id) => { end = id; go() }} />
      </div>
      {#if path}
        <p>{path.length === 1 ? 'Directly linked.' : `Linked in ${path.length} steps. A chain shows how they are related, not that they work together.`}</p>
        <ol class="steps">
          {#each path as step (step.to)}
            {@const l = step.links.toSorted((a, b) => b.evidence.length - a.evidence.length)[0]}
            {@const items = l.evidence.map((i) => evidence[i])}
            <li><p class="says">{describe(atlas, l)}</p><Quote item={items.find((e) => e.quote) ?? items[0]} companies={[atlas.byId.get(step.from), atlas.byId.get(step.to)]} /></li>
          {/each}
        </ol>
      {:else if pair}<p>No chain of sourced links joins these two companies yet.</p>
      {:else}<p class="small">Start with</p><ul class="rows">{#each top as c (c.id)}{@render row(c, `${c.degree} linked companies`)}{/each}</ul>{/if}
    {/if}
  </aside>
</main>
