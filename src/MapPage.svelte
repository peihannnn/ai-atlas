<script>
  import { landscape } from './lib/journey.js'
  import { shortName } from './lib/world.js'
  import { LENSES, describe, findPath, neighbours, visibleLinks } from './lib/atlas.js'
  import Network from './Network.svelte'
  import Picker from './Picker.svelte'
  import Quote from './Quote.svelte'
  import Web from './Web.svelte'
  let { atlas, evidence, company = null, pair = null } = $props()
  // svelte-ignore state_referenced_locally
  const places = landscape(atlas)
  let wide = $state(innerWidth), lens = $state('all'), start = $state(null), end = $state(null)
  $effect(() => { [start, end] = pair ?? [company?.id ?? null, null] })
  const go = () => { if (start && end && start !== end) location.hash = `#/path/${start}/${end}` }
  const path = $derived(pair ? findPath(atlas, ...pair) : null)
  const pathIds = $derived(path ? [pair[0], ...path.map((p) => p.to)] : [])
  const links = $derived(visibleLinks(atlas, pair ? {} : { lens }))
  const top = $derived(atlas.companies.toSorted((a, b) => b.degree - a.degree).slice(0, 6))
  const near = $derived(company ? neighbours(atlas, company.id, links) : [])
</script>

{#snippet row(c, note)}
  <li><a href="#/network/{c.id}"><span><b>{c.name}</b><small class="small">{note}</small></span></a></li>
{/snippet}

<svelte:window bind:innerWidth={wide} />
<main class="network">
  <div class="canvas">
    {#if path}{#key pathIds.join()}<Web {atlas} map={places} trail={pathIds} compact={wide < 700} />{/key}{:else}<Network {atlas} {links} selectedId={company?.id} {pathIds} />{/if}
    {#if !pair}
      <div class="lenses" role="group" aria-label="Kind of link">
        {#each LENSES as l}<button aria-pressed={lens === l.id} onclick={() => (lens = l.id)}>{l.name}</button>{/each}
      </div>
    {/if}
  </div>
  <aside>
    {#if company}
      <p class="small row"><span>{company.group}</span><a href="#/network">Whole map</a></p>
      <h1>{shortName(company)}</h1>
      <p><a class="solid" href="#/company/{company.id}">Open {shortName(company)}</a></p>
      <p class="small">Linked to {near.length}{near.length < company.degree ? ` of ${company.degree}, with this filter` : near.length === 1 ? ' company' : ' companies'}. Choose one to move there.</p>
      <ul class="rows">{#each near as n (n.company.id)}{@render row(n.company, n.links.map((l) => describe(atlas, l)).join('. '))}{/each}</ul>
    {:else if pair}
      <p class="small row"><span>Connection</span><a href="#/network">Whole map</a></p>
      <h1>{shortName(atlas.byId.get(pair[0]))} to {shortName(atlas.byId.get(pair[1]))}</h1>
    {:else}
      <h1>How does it all connect?</h1>
      <p>Each dot is a company, and each line is a tie with a source. Blue marks investors and their money. Choose a dot, or ask about two companies.</p>
    {/if}
    {#if !company}
      <div class="ask">
        <span>How is</span><Picker {atlas} label="First company" value={start} onpick={(id) => { start = id; go() }} />
        <span>connected to</span><Picker {atlas} label="Second company" value={end} onpick={(id) => { end = id; go() }} />
      </div>
      {#if path}
        <p>{path.length === 1 ? 'Directly linked.' : `Linked in ${path.length} steps. A chain shows how they are related, not that they work together. Companies on the route are moved into line.`}</p>
        <ol class="steps">
          {#each path as step (step.to)}
            {@const l = step.links.toSorted((a, b) => b.evidence.length - a.evidence.length)[0]}
            {@const items = l.evidence.map((i) => evidence[i])}
            <li><p class="says">{describe(atlas, l)}</p><Quote item={items.find((e) => e.quote) ?? items[0]} companies={[atlas.byId.get(step.from), atlas.byId.get(step.to)]} /></li>
          {/each}
        </ol>
      {:else if pair}<p>No chain of sourced links joins these two companies yet.</p>
      {:else}<h2>Most connected</h2><ul class="rows">{#each top as c (c.id)}{@render row(c, `Linked to ${c.degree} companies`)}{/each}</ul>{/if}
    {/if}
  </aside>
</main>
