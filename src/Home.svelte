<script>
  import { describe, evidenceDate } from './lib/atlas.js'
  import { STORIES, buildStory, leadQuote, worthOf } from './lib/stories.js'
  import Flow from './Flow.svelte'
  import Picker from './Picker.svelte'
  import Quote from './Quote.svelte'
  import Tile from './Tile.svelte'
  import Worth from './Worth.svelte'
  let { atlas, evidence, storyId } = $props()
  let focus = $state(null), start = $state(null), end = $state(null), panel = $state()
  // svelte-ignore state_referenced_locally
  const stories = STORIES.map(({ id }) => buildStory(atlas, id))
  const story = $derived(stories.find((s) => s.id === storyId))
  const worth = $derived(worthOf(atlas, story))
  const lead = $derived(leadQuote(atlas, evidence, story.lead))
  const s = $derived(atlas.stats), n = (x) => x.toLocaleString('en-US')
  $effect(() => { void storyId; focus = null })
  $effect(() => { void focus; if (panel) panel.scrollTop = 0 })
  const go = () => { if (start && end && start !== end) location.hash = `#/path/${start}/${end}` }

  const company = $derived(focus && atlas.byId.get(focus))
  const best = (l) => l.evidence.map((i) => evidence[i]).toSorted((a, b) => !!b.quote - !!a.quote || evidenceDate(b) - evidenceDate(a))[0]
  // Links with a quote first, then those with the most evidence.
  const proof = $derived(!focus ? [] : story.lines.filter((l) => l.a === focus || l.b === focus).flatMap((l) => l.links).map((l) => ({ l, item: best(l) }))
    .sort((a, b) => !!b.item.quote - !!a.item.quote || b.l.evidence.length - a.l.evidence.length))
  const pair = (l) => [atlas.byId.get(l.from), atlas.byId.get(l.to)]
</script>

<main class="home">
  <section class="top">
    <div class="finding" aria-live="polite">
      <h1>{story.title}</h1>
      <p>{story.text}</p>
    </div>
    <form class="finder" onsubmit={(e) => e.preventDefault()}>
      <p><b>How are two companies connected?</b> <a href="#/path/deepseek/nvidia">Try DeepSeek and Nvidia</a></p>
      <div><Picker {atlas} label="First company" placeholder="First company" value={start} onpick={(id) => { start = id; go() }} />
        <Picker {atlas} label="Second company" placeholder="Second company" value={end} onpick={(id) => { end = id; go() }} /></div>
    </form>
  </section>

  <nav class="questions" aria-label="Questions">
    {#each stories as q}<a href={q.id === 'map' ? '#/money' : `#/ask/${q.id}`} aria-current={q.id === storyId ? 'true' : undefined}><b>{q.figure}</b><span>{q.label}</span></a>{/each}
  </nav>

  <div class="board">
    <section class="picture" aria-label="Who funds and works with whom">
      <Flow {atlas} {story} {focus} onfocus={(id) => (focus = id)} />
      <p class="key"><span><i class="money"></i>Investment</span>{#if story.lines.some((l) => l.kind === 'deal')}<span><i class="deal"></i>Supply or partnership</span>{/if}<span>Each line is a sourced link, not an amount of money. Small curves show valuation over time, each on its own scale.</span></p>
    </section>

    <aside class="proof" bind:this={panel}>
      {#if company}
        <div class="who"><Tile {company} size={44} /><div><h2>{company.name}</h2><p class="small">{company.group}</p></div><button class="close" onclick={() => (focus = null)} aria-label="Close {company.name}">×</button></div>
        <a class="solid" href="#/company/{company.id}">All {company.degree} links</a>
        {#each proof.slice(0, 6) as { l, item } (l.type + l.from + l.to)}
          <div class="piece"><p class="says"><Tile company={atlas.byId.get(l.from === company.id ? l.to : l.from)} size={24} />{describe(atlas, l)}</p><Quote {item} companies={pair(l)} /></div>
        {/each}
        {#if proof.length > 6}<p class="small">{proof.length - 6} more in this picture. See them on its page.</p>{/if}
      {:else}
        <h2>The evidence</h2>
        <p class="small">Point at a company, or tap it, to see the proof behind its lines.</p>
        {#if lead}<div class="piece"><p class="says"><Tile company={pair(lead.link)[0]} size={24} />{describe(atlas, lead.link)}</p><Quote item={lead.item} companies={pair(lead.link)} /></div>{/if}
        {#if worth.length > 1}<Worth list={worth} />{/if}
      {/if}
    </aside>
  </div>

  <footer>
    <p>{n(s.linked)} linked companies and investors, {n(s.pairs)} linked pairs and {n(s.evidence)} pieces of evidence, collected 22 December 2026. A missing line means no source was found, not that there is no link. <a href="#/about">How this was made</a></p>
    <p><a href="#/network">See every company on one map</a></p>
  </footer>
</main>
