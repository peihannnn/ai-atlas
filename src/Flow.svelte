<script>
  import { GROUPS, money } from './lib/atlas.js'
  import { layoutFlow } from './lib/flow.js'
  import Spark from './Spark.svelte'
  import Tile from './Tile.svelte'
  let { atlas, story, focus, onfocus } = $props()
  let width = $state(0), away = $state(false), mouse = true
  const narrow = $derived(width < 720)
  const view = $derived(width ? layoutFlow({ columns: narrow ? story.narrow : story.columns, lines: story.lines }, width, narrow) : null)
  // Leaving the picture brings every line back; the evidence stays open to read.
  const lit = $derived(focus && !away ? new Set([focus, ...story.lines.filter((l) => l.a === focus || l.b === focus).flatMap((l) => [l.a, l.b])]) : null)
  const on = (l) => l.a === focus || l.b === focus
  const count = (id) => new Set(story.lines.filter((l) => l.a === id || l.b === id).map((l) => (l.a === id ? l.b : l.a))).size
  const backers = (id) => new Set(atlas.linksOf.get(id).filter((l) => l.type === 'investment' && l.to === id).map((l) => l.from)).size
  const funds = (id) => atlas.linksOf.get(id).filter((l) => l.type === 'investment' && l.from === id).length
  // With a mouse, pointing shows the evidence and a click opens the page.
  // On a touch screen the first tap shows the evidence, the second opens the page.
  function click(e, id) { if (!mouse && focus !== id) { e.preventDefault(); onfocus(id) } }
</script>

<div class={['flow', lit && 'dim', narrow && 'narrow']} bind:clientWidth={width} role="group" aria-label={story.title} onpointerleave={(e) => { if (e.pointerType === 'mouse') away = true }} onpointerenter={() => (away = false)} onfocusin={() => (away = false)} style="height:{view?.height ?? 760}px">
  {#if view}
    {#key story.id}
      <svg {width} height={view.height} aria-hidden="true">
        {#each view.paths as p, i (p.key)}<path class={[p.kind, lit && on(p) && 'on']} d={p.d} pathLength={p.kind === 'money' ? 1 : null} style="--wait:{(i % 14) * 25}ms" />{/each}
        {#if lit}{#each view.paths.filter((p) => on(p) && p.kind === 'money') as p (p.key)}<path class={['dots', p.back && 'back']} d={p.d} />{/each}{/if}
      </svg>
    {/key}
    {#each view.titles as t}<p class="lane {t.align}" style="left:{t.x}px;top:{t.y}px;width:{t.w}px"><b>{t.title}</b>{#if t.more}<span>{t.more}</span>{/if}</p>{/each}
    {#each view.nodes as n (n.id)}
      {@const c = atlas.byId.get(n.id)}
      {@const name = c.name.replace(/ \(.*/, '')}
      {@const worth = atlas.series[n.id]?.valuation}
      <a href="#/company/{n.id}" class={['stop', n.align, n.hub ? 'hub' : n.box && 'box', n.hub && n.h > 130 && !narrow && 'tall', lit?.has(n.id) && 'on', lit && focus === n.id && 'chosen']} style="left:{n.x}px;top:{n.y}px;width:{n.w}px;height:{n.h}px;--c:{GROUPS[c.group]}"
        aria-label="{c.name}, linked to {count(n.id)} in this picture" title={c.name}
        onpointerdown={(e) => (mouse = e.pointerType === 'mouse')} onpointerenter={(e) => { if (e.pointerType === 'mouse') onfocus(n.id) }} onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onfocus(n.id) }} onclick={(e) => click(e, n.id)}>
        {#if n.hub}
          <span class="text"><b>{name}</b><small>{#if worth}<strong>{money(worth.at(-1).value)}</strong>{/if}{#if !narrow || !worth}<span>{backers(n.id) ? `${backers(n.id)} backers` : `Funds ${funds(n.id)} companies`}</span>{/if}</small></span>
          {#if worth?.length > 2 && !narrow}<Spark points={worth} width={n.h > 130 ? n.w - 32 : 72} height={n.h > 130 ? 56 : 30} />{/if}
        {:else}
          {#if !narrow}<Tile company={c} size={n.box ? 20 : 26} />{/if}
          <span class="text"><b>{name}</b>{#if !narrow && !n.box}<small>{story.note(n.id)}</small>{/if}</span>
        {/if}
      </a>
    {/each}
  {/if}
</div>
