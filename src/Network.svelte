<script>
  import { untrack } from 'svelte'
  import { GROUPS } from './lib/atlas.js'
  let { atlas, links, selectedId = null, pathIds = [], mini = false, base = '#/network/' } = $props()
  let width = $state(0), height = $state(0), hoverId = $state(null)
  let view = $state({ k: 1, x: 0, y: 0 }), whole = $state(1)
  const radius = (c) => 3 + Math.sqrt(c.degree) * 1.9

  const nodes = $derived.by(() => {
    const ids = new Set(links.flatMap((l) => [l.from, l.to]))
    for (const id of [selectedId, ...pathIds]) if (atlas.byId.get(id)?.degree) ids.add(id)
    return [...ids].map((id) => atlas.byId.get(id)).sort((a, b) => b.degree - a.degree)
  })
  const focusId = $derived(hoverId ?? (pathIds.length ? null : selectedId))
  const lit = $derived.by(() => {
    if (focusId) return new Set([focusId, ...links.filter((l) => l.from === focusId || l.to === focusId).flatMap((l) => [l.from, l.to])])
    return pathIds.length ? new Set(pathIds) : null
  })
  const onPath = (l) => pathIds.some((id, i) => i && ((l.from === id && l.to === pathIds[i - 1]) || (l.to === id && l.from === pathIds[i - 1])))
  const isLit = (l) => (focusId ? l.from === focusId || l.to === focusId : onPath(l))
  // A soft patch of colour and a name for each category.
  const regions = $derived.by(() => Object.entries(GROUPS).map(([name, color]) => {
    const at = nodes.filter((c) => c.group === name)
    if (at.length < 4) return null
    const x = at.reduce((s, c) => s + c.x, 0) / at.length, y = at.reduce((s, c) => s + c.y, 0) / at.length
    return { name, color, x, y, r: 1.5 * Math.sqrt(at.reduce((s, c) => s + (c.x - x) ** 2 + (c.y - y) ** 2, 0) / at.length) + 30 }
  }).filter(Boolean))
  const regionSize = $derived(width < 560 ? 13 : 21)
  // Category names move up or down a little when two would overlap.
  const regionNames = $derived.by(() => {
    const out = []
    for (const g of regions) {
      const w = g.name.length * regionSize * 0.56, h = regionSize * 1.15
      const x = Math.max(w / 2 + 4, Math.min(width - w / 2 - 4, px(g)))
      const y = [0, -1, 1, -2, 2].map((n) => py(g) + n * h).find((y) => !out.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - y) < h))
      if (y !== undefined) out.push({ ...g, x, y, w, h })
    }
    return out
  })
  const curve = (a, b) => {
    const [x1, y1, x2, y2] = [px(a), py(a), px(b), py(b)]
    return `M${x1},${y1}Q${(x1 + x2) / 2 + (y2 - y1) * 0.14},${(y1 + y2) / 2 - (x2 - x1) * 0.14} ${x2},${y2}`
  }
  const px = (c) => c.x * view.k + view.x, py = (c) => c.y * view.k + view.y
  const r = (c) => Math.max(2.5, radius(c) * Math.min(1.3, Math.max(0.5, view.k)))

  // Show as many names as fit without touching; zooming in reveals more.
  const labels = $derived.by(() => {
    const out = []
    // Names must also stay clear of the larger dots.
    const placed = nodes.filter((c) => c.degree >= 6 && (!lit || lit.has(c.id))).map((c) => ({ id: c.id, x0: px(c) - r(c), y0: py(c) - r(c), w: r(c) * 2, h: r(c) * 2 }))
    if (!lit && !mini) for (const g of regionNames) placed.push({ x0: g.x - g.w / 2, y0: g.y - g.h / 2, w: g.w, h: g.h })
    const rank = (c) => (c.id === focusId ? 1e6 : lit?.has(c.id) ? 1e4 : 0) + c.degree
    for (const c of nodes.toSorted((a, b) => rank(b) - rank(a))) {
      if (lit && !lit.has(c.id)) continue
      if (mini && c.id !== selectedId) continue
      // From far away only the best connected are named. Zooming in names the rest.
      if (!lit && c.degree < 8 / (view.k / whole) ** 2) continue
      const big = c.degree >= 16, size = big || mini ? 14 : 12
      const w = c.name.length * size * 0.55 + 6, x = px(c), y = py(c)
      if (x < -40 || x > width + 40 || y < -20 || y > height + 20) continue
      const h = size * 1.3, gap = r(c) + 3
      const spots = [['start', x + gap, y], ['end', x - gap, y], ['middle', x, y - gap - h / 2], ['middle', x, y + gap + h / 2]]
        .map(([anchor, tx, ty]) => ({ anchor, tx, ty, x0: anchor === 'start' ? tx : anchor === 'end' ? tx - w : tx - w / 2, y0: ty - h / 2, w, h }))
        .filter((b) => b.x0 >= 0 && b.x0 + w <= width)
      const clear = (b, others) => !others.some((p) => p.id !== c.id && b.x0 < p.x0 + p.w && p.x0 < b.x0 + w && b.y0 < p.y0 + p.h && p.y0 < b.y0 + h)
      // The best-connected companies may cover a dot, but never another name.
      const spot = spots.find((b) => clear(b, placed)) ?? (big ? spots.find((b) => clear(b, placed.filter((p) => !p.id))) : null)
      if (!spot) continue
      placed.push({ x0: spot.x0, y0: spot.y0, w, h })
      out.push({ c, x: spot.tx, y: spot.ty, size, big, anchor: spot.anchor })
    }
    return out
  })

  function fit(list) {
    // A few pairs float far from everyone else; they shouldn't shrink the map.
    if (list === nodes && nodes.length > 60) list = nodes.filter((c) => c.degree > 1)
    if (!width || !list.length) return
    const xs = list.map((c) => c.x), ys = list.map((c) => c.y)
    const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const k = Math.min(mini ? 1.2 : 2.4, (width - 90) / (b - a || 1), (height - (mini ? 40 : 150)) / (d - c || 1))
    whole = k
    view = { k, x: width / 2 - ((a + b) / 2) * k, y: height / 2 + (mini ? 0 : 22) - ((c + d) / 2) * k }
  }
  $effect(() => {
    void [width, height, links, selectedId, pathIds.join()]
    untrack(() => fit(lit && lit.size > 1 ? nodes.filter((c) => lit.has(c.id)) : nodes))
  })

  function zoom(f, cx = width / 2, cy = height / 2) {
    const k = Math.min(8, Math.max(0.15, view.k * f)), s = k / view.k
    view = { k, x: cx - (cx - view.x) * s, y: cy - (cy - view.y) * s }
  }
  function wheel(node) {
    // Scrolling moves the map; pinch or Ctrl/Cmd + scroll zooms.
    const on = (e) => { if (mini) return; e.preventDefault(); if (!e.ctrlKey && !e.metaKey) { view = { ...view, x: view.x - e.deltaX, y: view.y - e.deltaY }; return } const b = node.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.008), e.clientX - b.left, e.clientY - b.top) }
    node.addEventListener('wheel', on, { passive: false })
    return () => node.removeEventListener('wheel', on)
  }
  const fingers = new Map()
  let moved = 0
  function down(e) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) moved = 0 }
  function drag(e) {
    const was = fingers.get(e.pointerId); if (!was) return
    const others = [...fingers].filter(([id]) => id !== e.pointerId).map(([, p]) => p)
    if (others.length) {
      const b = e.currentTarget.getBoundingClientRect(), o = others[0]
      zoom(Math.hypot(e.clientX - o[0], e.clientY - o[1]) / (Math.hypot(was[0] - o[0], was[1] - o[1]) || 1), (e.clientX + o[0]) / 2 - b.left, (e.clientY + o[1]) / 2 - b.top)
      moved = 99
    } else {
      moved += Math.abs(e.clientX - was[0]) + Math.abs(e.clientY - was[1])
      if (moved > 4) view = { ...view, x: view.x + e.clientX - was[0], y: view.y + e.clientY - was[1] }
    }
    fingers.set(e.pointerId, [e.clientX, e.clientY])
  }
  const up = (e) => fingers.delete(e.pointerId)
</script>

<svelte:window onpointerup={up} onpointercancel={up} />
<div class={['map', mini && 'mini']} bind:clientWidth={width} bind:clientHeight={height}>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <svg {width} {height} role="group" aria-label="Map of {nodes.length} companies and {links.length} links" {@attach wheel}
    onpointerdown={mini ? null : down} onpointermove={mini ? null : drag} onclickcapture={(e) => { if (moved > 4) { e.preventDefault(); e.stopPropagation() } }} ondragstart={(e) => e.preventDefault()}>
    <defs>{#each regions as g, i}<radialGradient id="g{mini ? 'm' : ''}{i}"><stop offset="0" stop-color="#f4f0e6" stop-opacity="0.05" /><stop offset="1" stop-color="#f4f0e6" stop-opacity="0" /></radialGradient>{/each}</defs>
    {#each regions as g, i (g.name)}<circle cx={px(g)} cy={py(g)} r={g.r * view.k} fill="url(#g{mini ? 'm' : ''}{i})" />{/each}
    {#each links as l (l.type + l.from + l.to)}
      {@const a = atlas.byId.get(l.from)}{@const b = atlas.byId.get(l.to)}
      <path class={['tie', l.type === 'investment' && 'paid', lit && (isLit(l) ? 'on' : 'off')]} d={curve(a, b)} stroke-width={Math.min(4, 0.7 + l.evidence.length * 0.3)} />
    {/each}
    {#each nodes as c (c.id)}
      <a href="{base}{c.id}" tabindex={mini ? -1 : 0} aria-label="{c.name}, linked to {c.degree} companies" class={['node', c.group === 'Investors' && 'investor', (c.id === selectedId || pathIds.includes(c.id)) && 'chosen', lit && !lit.has(c.id) && 'off']}
        onpointerenter={(e) => { if (e.pointerType === 'mouse' && !fingers.size) hoverId = c.id }} onpointerleave={() => (hoverId = null)} onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) hoverId = c.id }} onblur={() => (hoverId = null)}>
        <circle class="hit" cx={px(c)} cy={py(c)} r={Math.max(10, r(c))} />
        <circle cx={px(c)} cy={py(c)} r={r(c)} />
      </a>
    {/each}
    {#if !lit && !mini}{#each regionNames as g (g.name)}<text class="region" x={g.x} y={g.y} font-size={regionSize} text-anchor="middle">{g.name}</text>{/each}{/if}
    {#each labels as t (t.c.id)}
      <text class={['label', t.big && 'big', t.c.id === focusId && 'chosen']} x={t.x} y={t.y} font-size={t.size} text-anchor={t.anchor}>{t.c.name}</text>
    {/each}
  </svg>
  {#if !mini}<div class="zoom">
    <button onclick={() => zoom(1.4)} aria-label="Zoom in">+</button>
    <button onclick={() => zoom(1 / 1.4)} aria-label="Zoom out">−</button>
    <button onclick={() => fit(nodes)}>Fit</button>
  </div>{/if}
</div>
