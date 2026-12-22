<script>
  import { LENSES, buildAtlas, describe, evidenceDate, findPath, visibleLinks } from './lib/atlas.js'
  import Company from './Company.svelte'
  import Map from './Map.svelte'
  import Picker from './Picker.svelte'
  import Quote from './Quote.svelte'
  let { data, evidence } = $props()
  // svelte-ignore state_referenced_locally
  const atlas = buildAtlas(data)
  const s = atlas.stats

  let lens = $state('all'), region = $state('All'), hash = $state(location.hash), panel
  const route = $derived(hash.replace(/^#\/?/, '').split('/'))
  const company = $derived(route[0] === 'company' ? atlas.byId.get(route[1]) : null)
  const pair = $derived(route[0] === 'path' && atlas.byId.has(route[1]) && atlas.byId.has(route[2]) ? [route[1], route[2]] : null)
  const path = $derived(pair ? findPath(atlas, ...pair) : null)
  const pathIds = $derived(path ? [pair[0], ...path.map((p) => p.to)] : [])
  const links = $derived(visibleLinks(atlas, pair ? {} : { lens, region }))

  let start = $state(null), end = $state(null)
  $effect(() => { if (pair) [start, end] = pair })
  const go = () => { if (start && end && start !== end) location.hash = `#/path/${start}/${end}` }

  // Newest first, at most one per pair, so the list isn't all one company.
  const latest = $derived.by(() => {
    const seen = {}, out = []
    const items = links.map((l) => ({ l, e: l.evidence.map((i) => evidence[i]).filter((e) => e.quote).toSorted((a, b) => evidenceDate(b) - evidenceDate(a))[0] })).filter((x) => x.e)
    for (const x of items.sort((a, b) => evidenceDate(b.e) - evidenceDate(a.e))) {
      if ([x.l.from, x.l.to].some((id) => (seen[id] ?? 0) >= 2)) continue
      for (const id of [x.l.from, x.l.to]) seen[id] = (seen[id] ?? 0) + 1
      out.push(x)
      if (out.length === 8) break
    }
    return out
  })
  function onHash() {
    hash = location.hash
    if (panel) panel.scrollTop = 0
    if (route[0] && matchMedia('(max-width: 960px)').matches) panel?.scrollIntoView({ block: 'start' })
  }
  const n = (x) => x.toLocaleString('en-US')
</script>

<svelte:window onhashchange={onHash} />

<header>
  <a class="brand" href="#/">AI Atlas</a>
  <Picker {atlas} label="Find a company" placeholder="Find a company or investor" onpick={(id) => (location.hash = `#/company/${id}`)} />
</header>

<main>
  <section class="intro">
    <h1>How the AI companies are connected, with the evidence</h1>
    <p>{n(s.pairs)} linked pairs across {s.linked} companies and investors. Every link opens the quote or record behind it.</p>
  </section>

  <section class="ask" aria-label="Find the connection between two companies">
    <span>How is</span>
    <Picker {atlas} label="First company" value={start} onpick={(id) => { start = id; go() }} />
    <span>connected to</span>
    <Picker {atlas} label="Second company" value={end} onpick={(id) => { end = id; go() }} />
    <a class="try" href="#/path/mistral-ai/moonshot-ai-kimi">Try Mistral and Moonshot</a>
  </section>

  {#if !pair}
    <div class="controls">
      <div class="lenses" role="group" aria-label="Kind of link">
        {#each LENSES as l}<button aria-pressed={lens === l.id} onclick={() => (lens = l.id)}>{l.name}</button>{/each}
      </div>
      <label>Region <select bind:value={region}>{#each ['All', 'US', 'China', 'Europe', 'Elsewhere'] as r}<option>{r}</option>{/each}</select></label>
    </div>
  {/if}

  <div class="atlas">
    <div>
      <Map {atlas} {links} selectedId={company?.id} {pathIds} />
      <p class="key"><i></i>Company <i class="investor"></i>Investor. Bigger dots have more links; thicker lines have more evidence. Drag to move, pinch or use the buttons to zoom.</p>
    </div>
    <aside bind:this={panel}>
      {#if company}
        {#key company.id}<Company {atlas} {company} {links} {evidence} />{/key}
      {:else if pair}
        <a class="back" href="#/">Back to overview</a>
        <h2>{atlas.byId.get(pair[0]).name} to {atlas.byId.get(pair[1]).name}</h2>
        {#if path}
          <p>{path.length === 1 ? 'Directly linked.' : `Linked in ${path.length} steps. A chain shows how they are related, not that they work together.`}</p>
          <ol class="steps">
            {#each path as step (step.to)}
              {@const l = step.links.toSorted((a, b) => b.evidence.length - a.evidence.length)[0]}
              {@const items = l.evidence.map((i) => evidence[i])}
              <li><p class="says">{describe(atlas, l)}</p>
                <Quote item={items.find((e) => e.quote) ?? items[0]} companies={[atlas.byId.get(step.from), atlas.byId.get(step.to)]} /></li>
            {/each}
          </ol>
        {:else}<p>No chain of sourced links joins these two companies yet.</p>{/if}
      {:else}
        <h2>Latest evidence</h2>
        {#each latest as { l, e } (l.type + l.from + l.to)}
          <section class="link">
            <p class="says"><a href="#/company/{l.to}">{describe(atlas, l)}</a></p>
            <Quote item={e} companies={[atlas.byId.get(l.from), atlas.byId.get(l.to)]} />
          </section>
        {/each}
      {/if}
    </aside>
  </div>

  <section class="method">
    <h2>Where the evidence comes from</h2>
    <p>
      A program read {n(s.sentences)} sentences in the Wikipedia articles of AI companies, their suppliers and their investors, and kept the ones that say how two companies are related.
      All {s.reviewed} matches were then checked: {s.rejected} were removed and {s.relabelled} corrected. The rest of the {s.evidence} pieces of evidence are funding records with a source.
      The checking was done by an AI model, so follow the source before relying on a link.
    </p>
    <p>
      A missing link doesn't mean two companies are unrelated. It means no sentence was found. Collected 22 December 2026.
      Quotes: Wikipedia contributors, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Valuation and revenue: <a href="https://epoch.ai/data/ai-companies">Epoch AI</a>, CC BY. Company facts: Wikidata.
      <a href="https://github.com/peihannnn/ai-atlas">Data and code on GitHub</a>.
    </p>
  </section>
</main>
