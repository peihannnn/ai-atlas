<script>
  import { layout } from './lib/layout.js'
  let { graph, selectedId } = $props()
  let width = $state(0)
  let hoverId = $state(null)

  const height = $derived(width < 560 ? 760 : Math.max(600, Math.min(760, width * 0.78)))
  let positions = new Map()
  let positionsWidth = 0
  const view = $derived.by(() => {
    if (!width) return { nodes: [], links: [] }
    const next = layout(graph, width, height, positionsWidth === width ? positions : undefined)
    if (positionsWidth !== width) positions = new Map()
    positionsWidth = width
    for (const n of next.nodes) positions.set(n.id, { x: n.x, y: n.y })
    return next
  })
  const focusId = $derived(hoverId ?? selectedId)
  const touching = $derived(new Set(
    view.links.filter((l) => l.source.id === focusId || l.target.id === focusId)
      .flatMap((l) => [l.source.id, l.target.id]),
  ))
  const hasFocus = $derived(view.nodes.some((n) => n.id === focusId))
  const isOn = (l) => l.source.id === focusId || l.target.id === focusId
  const href = (n) => `#/${n.kind}/${n.id}`
</script>

<div class="graph" bind:clientWidth={width}>
  <svg {width} {height} role="group" aria-label="Relationship map of AI companies and their funders">
    {#each view.links as l (`${l.source.id}|${l.target.id}|${l.type}`)}
      <line class={['tie', l.type, hasFocus && (isOn(l) ? 'on' : 'off')]}
        x1={l.source.x} y1={l.source.y} x2={l.target.x} y2={l.target.y} />
    {/each}
    {#each view.nodes as n (n.id)}
      <a href={href(n)} aria-label="{n.name}, {n.kind}"
        class={['node', n.kind, n.id === focusId && 'focus', hasFocus && n.id !== focusId && !touching.has(n.id) && 'off']}
        onmouseenter={() => (hoverId = n.id)} onmouseleave={() => (hoverId = null)}
        onfocus={() => (hoverId = n.id)} onblur={() => (hoverId = null)}>
        {#if n.labelled}
          <rect x={n.x - n.w / 2} y={n.y - n.h / 2} width={n.w} height={n.h} />
          <text x={n.x} y={n.y} font-size={n.size}>{n.name}</text>
        {:else}
          <circle class="hit" cx={n.x} cy={n.y} r="11" />
          <circle cx={n.x} cy={n.y} r="4" />
          <title>{n.name}</title>
        {/if}
      </a>
    {/each}
  </svg>
</div>
