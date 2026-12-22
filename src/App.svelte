<script>
  import companiesCsv from '../data/companies.csv?raw'
  import fundersCsv from '../data/funders.csv?raw'
  import tiesCsv from '../data/ties.csv?raw'
  import { buildAtlas, fundedBy, graphFor, rankFunders } from './lib/atlas.js'
  import Graph from './Graph.svelte'
  import Panel from './Panel.svelte'

  const atlas = buildAtlas({ companiesCsv, fundersCsv, tiesCsv })
  const ranking = rankFunders(atlas)
  const shared = ranking.filter((r) => r.companies.length > 1)

  // The headline is worked out from the data, so it can't go stale.
  const ids = (c) => new Set(fundedBy(atlas, c).map((f) => f.node.id))
  const openai = ids('openai')
  const inBoth = [...ids('anthropic')].filter((id) => openai.has(id)).length
  const crossing = ranking.filter((r) => {
    const china = r.companies.filter((c) => c.region === 'China').length
    return china > 0 && china < r.companies.length
  }).length

  const typeNames = { funding: 'Funding', acquisition: 'Acquisition', people: 'Shared founders', rival: 'Rivals' }
  let region = $state('All')
  let types = $state(['funding', 'acquisition', 'people'])
  let sharedOnly = $state(true)
  let query = $state('')
  let hash = $state(location.hash)
  let panel

  const selected = $derived.by(() => {
    const [, kind, id] = hash.split('/')
    const node = atlas.byId.get(id)
    return node?.kind === kind ? node : null
  })
  const graph = $derived(graphFor(atlas, { region, types, sharedOnly, keep: selected?.id }))
  const matches = $derived(query.trim()
    ? [...atlas.byId.values()].filter((n) => n.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8)
    : [])

  function onHash() {
    hash = location.hash
    query = ''
    if (panel) panel.scrollTop = 0
    // On phones the panel sits under the map, so bring it into view.
    if (selected && matchMedia('(max-width: 900px)').matches) panel?.scrollIntoView({ block: 'start' })
  }
</script>

<svelte:window onhashchange={onHash} />

<header>
  <a class="brand" href="#/">AI Atlas</a>
  <div class="search">
    <input type="search" bind:value={query} placeholder="Find a company or funder" aria-label="Find a company or funder" />
    {#if query.trim()}
      <ul>
        {#each matches as m (m.id)}
          <li><a href="#/{m.kind}/{m.id}" onclick={() => (query = '')}>{m.name} <span>{m.kind}</span></a></li>
        {:else}
          <li class="none">No company or funder with that name</li>
        {/each}
      </ul>
    {/if}
  </div>
</header>

<main>
  <section class="intro">
    <h1>OpenAI and Anthropic share {inBoth} funders.</h1>
    <p>
      {#if crossing === 0}None of the {ranking.length} investors here backs both a Chinese lab and a Western one.
      {:else}{crossing} of the investors here back both a Chinese lab and a Western one.{/if}
      Choose a name to see who funds it, with a source for every link.
    </p>
  </section>

  <div class="controls">
    <label>Region
      <select bind:value={region}>
        {#each ['All', 'US', 'Europe', 'China'] as r}<option>{r}</option>{/each}
      </select>
    </label>
    <fieldset>
      <legend>Show</legend>
      {#each Object.entries(typeNames) as [type, name]}
        <label><input type="checkbox" value={type} bind:group={types} /><i class="key {type}"></i>{name}</label>
      {/each}
    </fieldset>
    <label><input type="checkbox" bind:checked={sharedOnly} />Only funders of 2+ companies</label>
  </div>

  <div class="atlas">
    <Graph {graph} selectedId={selected?.id} />
    <aside bind:this={panel} aria-live="polite">
      {#if selected}
        <Panel {atlas} node={selected} />
      {:else}
        <h2>Who backs the most labs</h2>
        <ol class="ranking">
          {#each shared.slice(0, 10) as r (r.funder.id)}
            <li>
              <a class="name" href="#/funder/{r.funder.id}">{r.funder.name}</a>
              <strong>{r.companies.length}</strong>
              <p class="quiet">{r.companies.map((c) => c.name).join(', ')}</p>
            </li>
          {/each}
        </ol>
      {/if}
    </aside>
  </div>
</main>

<footer>
  <p>
    Checked 21 December 2026. This covers the rounds described in the linked sources, not every past
    investor, so a missing line doesn't prove there is no investment. Amounts shown for a company are
    the whole round. An investor's own share appears only when a source states it.
  </p>
</footer>
