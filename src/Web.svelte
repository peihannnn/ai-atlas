<script>
  // The finish: every company and every link, engraved like the octopus. Companies are
  // sucker rings, links are stippled lines, and the route is one arm winding through them.
  import { untrack } from 'svelte'
  import { fade } from 'svelte/transition'
  import { neighbours } from './lib/atlas.js'
  import { chance } from './lib/journey.js'
  import { createInk } from './lib/ink.js'
  import { finish, trace } from './lib/octopus.js'
  import { shortName } from './lib/world.js'
  let { atlas, map, trail, compact = false } = $props()
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const BLUE = '169 192 255', CREAM = '244 240 230', SPREAD = 900
  let width = $state(0), height = $state(0), near = $state(null), settled = $state(still)
  const name = (id) => shortName(atlas.byId.get(id))
  const thick = $derived(compact ? 11 : 27)
  // The route's companies line up along a slow wave, so the arm can flow through them.
  const route = $derived(trail.map((id, i) => { const t = trail.length > 1 ? i / (trail.length - 1) : 0.5; return [width * (0.17 + 0.67 * t), height * (0.53 + 0.2 * Math.cos(t * Math.PI * Math.max(1.5, trail.length - 1)))] }))
  // It reaches in from the left edge, where the octopus is, and curls round the last one.
  const arm = $derived(width ? trace([[-width * 0.12, height * 1.02], [-width * 0.015, height * 0.93], ...route], route.at(-1)[1] > height / 2 ? -1 : 1, 4, compact ? 0.42 : 0.85) : [])
  // Everyone else keeps their place in the landscape, but makes room for the arm.
  const places = $derived.by(() => {
    const side = compact ? 16 : 44, top = compact ? 24 : 40, out = new Map()
    for (const [id, p] of map) {
      const q = { x: side + p.x * (width - side * 2), y: top + p.y * (height - top - (compact ? 22 : 40)) }
      let close = null, far = Infinity
      for (const a of arm) { const d = Math.hypot(a.x - q.x, a.y - q.y); if (d < far) { far = d; close = a } }
      const room = thick + (compact ? 6 : 16)
      if (close && far < room) q.y = close.y + (q.y < close.y ? -1 : 1) * (room + far * 0.5)
      out.set(id, q)
    }
    trail.forEach((id, i) => out.set(id, { x: route[i][0], y: route[i][1] }))
    return out
  })
  const spot = (id) => places.get(id)
  const size = (id) => (2 + Math.sqrt(atlas.byId.get(id).degree) * 1.05) * (compact ? 0.62 : 1)
  const links = $derived([...map.keys()].flatMap((id) => neighbours(atlas, id).filter((n) => id < n.company.id).map((n) => ({ a: id, b: n.company.id, paid: n.links.some((l) => l.type === 'investment'), bend: (chance(`${id} ${n.company.id}`) - 0.5) * 0.3 }))))

  // The route's names first, then the best connected companies that still fit.
  const type = document.createElement('canvas').getContext('2d')
  const labels = $derived.by(() => {
    if (!width) return []
    const placed = [], out = [], rest = compact ? [] : [...map.keys()].filter((id) => atlas.byId.get(id).degree > 8).sort((a, b) => atlas.byId.get(b).degree - atlas.byId.get(a).degree)
    for (const id of new Set([...trail, ...rest])) {
      const mine = trail.includes(id), px = mine ? (compact ? 13 : 19) : 13, p = spot(id), r = mine ? thick + 5 : size(id) + 4
      type.font = `600 ${px}px Geist, sans-serif`
      const w = type.measureText(name(id)).width + 16, h = px * 1.45
      const above = [-w / 2, -h - r], below = [-w / 2, r]
      for (const [dx, dy] of mine ? [...(p.y > height / 2 ? [below, above] : [above, below]), [-w / 2, -2 * h - r - 4], [-w / 2, h + r + 4]] : [[r, -h / 2], [-w - r, -h / 2], above, below]) {
        const b = { x: p.x + dx, y: p.y + dy, w, h }
        if (b.x < 4 || b.x + w > width - 4 || b.y < 3 || b.y + h > height - 2 || placed.some((q) => b.x < q.x + q.w + 5 && q.x < b.x + b.w + 5 && b.y < q.y + q.h + 3 && q.y < b.y + b.h + 3)) continue
        // Ordinary names keep clear of the arm.
        if (!mine && arm.some((q) => q.x > b.x - 20 && q.x < b.x + w + 20 && q.y > b.y - 18 && q.y < b.y + h + 18)) continue
        placed.push(b); out.push({ id, mine, px, ...b }); break
      }
    }
    return out
  })
  const curve = (g, a, b, k) => { g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2 - (b.y - a.y) * k, (a.y + b.y) / 2 + (b.x - a.x) * k, b.x, b.y); g.stroke() }
  function ring(g, x, y, r, color, bright) {
    g.fillStyle = '#0e0e0d'; g.beginPath(); g.arc(x, y, r + 1.5, 0, 6.2832); g.fill()
    g.strokeStyle = g.fillStyle = `rgb(${color} / ${bright})`; g.lineWidth = Math.max(1, r * 0.34); g.setLineDash([])
    g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.stroke()
    if (r > 3) { g.beginPath(); g.arc(x, y, r * 0.36, 0, 6.2832); g.fill() }
  }
  const color = (id) => (atlas.byId.get(id).group === 'Investors' ? BLUE : CREAM)

  function web(canvas) {
    const g = canvas.getContext('2d'), started = performance.now(), sheet = document.createElement('canvas'), sg = sheet.getContext('2d')
    $effect(() => {
      const w = width, h = height, ratio = Math.min(2, devicePixelRatio || 1), at = new Map([...map.keys()].map((id) => [id, spot(id)])), lit = near
      if (!w || !h) return
      canvas.width = sheet.width = w * ratio; canvas.height = sheet.height = h * ratio
      sg.scale(ratio, ratio); sg.lineCap = 'round'
      // Stippled links: round dots set close together, like the engraving.
      for (const l of links) { sg.strokeStyle = `rgb(${l.paid ? BLUE : CREAM} / ${l.paid ? 0.42 : 0.26})`; sg.lineWidth = compact ? 0.8 : 1.15; sg.setLineDash([0.01, compact ? 4 : 5.2]); curve(sg, at.get(l.a), at.get(l.b), l.bend) }
      let frame = 0
      function paint(now) {
        const t = still ? 1 : Math.min(1, (now - started) / SPREAD), e = 1 - (1 - t) ** 3
        g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = 'round'
        g.globalAlpha = Math.max(0, (t - 0.55) / 0.45) * (lit ? 0.3 : 1); g.drawImage(sheet, 0, 0, w, h); g.globalAlpha = 1
        const tied = new Set(lit ? [lit] : [])
        if (lit) for (const l of links) if (l.a === lit || l.b === lit) { tied.add(l.a).add(l.b); g.strokeStyle = `rgb(${l.paid ? BLUE : CREAM})`; g.lineWidth = 1.9; g.setLineDash([0.01, 4.2]); curve(g, at.get(l.a), at.get(l.b), l.bend) }
        // The companies spread out from where the octopus was.
        for (const [id, p] of at) ring(g, w / 2 + (p.x - w / 2) * e, h * 0.7 + (p.y - h * 0.7) * e, size(id), color(id), lit && !tied.has(id) ? 0.25 : 0.85)
        if (t < 1) frame = requestAnimationFrame(paint)
        else settled = true
      }
      frame = requestAnimationFrame(paint)
      return () => cancelAnimationFrame(frame)
    })
  }
  function reach(canvas) {
    const pen = createInk(canvas), started = performance.now() + (still ? 0 : SPREAD * 0.85)
    if (!pen) return
    let frame = 0
    function paint(now) {
      frame = requestAnimationFrame(paint)
      untrack(() => {
        if (!width || !arm.length) return
        const time = still ? 0 : now / 1000, long = still ? 1 : Math.max(0, Math.min(1, (now - started) / (900 + trail.length * 330))), grow = long < 0.5 ? 2 * long * long : 1 - (2 - 2 * long) ** 2 / 2
        const n = Math.floor(arm.length * grow)
        pen.begin(width, height, { x: 0, y: 0, k: 1 })
        if (n < 8) return
        const line = arm.slice(0, n).map((p, i) => { const t = i / (n - 1), sway = Math.sin(time * 1.1 - i * 0.022) * Math.min(1, i / 60) * (1 - t) * (compact ? 1.5 : 3.5); return { x: p.x + sway * 0.4, y: p.y + sway, r: thick * (1 - t) ** 0.7 + 2.5 } })
        pen.limb(finish(line), { seed: 20, side: 1, cell: compact ? 4 : 7 })
      })
    }
    frame = requestAnimationFrame(paint)
    return () => { cancelAnimationFrame(frame); pen.end() }
  }
  function move(e) {
    if (e.pointerType !== 'mouse' || !settled) return
    const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top
    let found = null, far = 18
    for (const id of map.keys()) { const p = spot(id), d = Math.hypot(p.x - x, p.y - y); if (d < far) { far = d; found = id } }
    if (found !== near) near = found
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class={['web', near && 'lit']} bind:clientWidth={width} bind:clientHeight={height} onpointermove={move} onpointerleave={() => (near = null)}>
  <canvas {@attach web} aria-hidden="true"></canvas>
  <canvas class="arm" {@attach reach} aria-hidden="true"></canvas>
  {#if settled}{#each trail.slice(0, -1) as id, i (id + i)}{@const p = spot(id)}<i style="left:{p.x}px;top:{p.y}px" in:fade={{ duration: still ? 0 : 400, delay: still ? 0 : 250 + i * 330 }}></i>{/each}{#each labels as l (l.id)}<span class={[l.mine && 'mine']} style="left:{l.x}px;top:{l.y}px;width:{l.w}px;height:{l.h}px;line-height:{l.h}px;font-size:{l.px}px" in:fade={{ duration: still ? 0 : 400, delay: still || !l.mine ? 0 : 250 + trail.indexOf(l.id) * 330 }}>{name(l.id)}</span>{/each}{/if}
  {#if near}{@const p = spot(near)}<span class="here" style="left:{Math.max(4, Math.min(width - 230, p.x + 14))}px;top:{Math.max(4, p.y - 34)}px"><b>{name(near)}</b> {neighbours(atlas, near).length} linked</span>{/if}
</div>

<style>
  .web { position: absolute; inset: 0; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .arm { transition: opacity 0.2s; }
  .lit .arm, .lit i { opacity: 0.35; }
  i { position: absolute; width: 15px; height: 15px; border: 4px solid var(--paper); border-radius: 50%; background: var(--money); box-shadow: 0 0 0 2px var(--money); transform: translate(-50%, -50%); pointer-events: none; }
  span { position: absolute; font-weight: 600; text-align: center; white-space: nowrap; pointer-events: none; color: #dcd7ca; text-shadow: 0 0 4px var(--paper), 0 0 3px var(--paper), 0 0 2px var(--paper), 0 0 2px var(--paper); transition: opacity 0.2s; }
  .mine { background: var(--money); color: var(--paper); letter-spacing: -0.015em; text-shadow: none; }
  .lit span:not(.here) { opacity: 0.25; }
  .here { z-index: 1; padding: 3px 9px; background: var(--ink); color: var(--paper); font-size: 14px; font-weight: 400; text-shadow: none; }
</style>
