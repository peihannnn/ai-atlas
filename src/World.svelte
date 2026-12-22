<script>
  // The whole AI industry as one octopus, an arm for each category.
  import { onMount, untrack } from 'svelte'
  import { describe, money, neighbours, summary } from './lib/atlas.js'
  import { createCreature } from './lib/creature.js'
  import { CATEGORIES, WORLD, layoutWorld, members, shortName, world } from './lib/world.js'
  let { atlas, evidence, category } = $props()
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const TOUR = ['nvidia', 'openai', 'softbank', 'google', 'andreessen-horowitz', 'anthropic', 'microsoft']
  const HEADS = ['nvidia', 'openai', 'anthropic', 'tencent']
  const PANEL = 220
  let width = $state(0), height = $state(0), focus = $state(null), arm = $state(null), touring = $state(false), diving = $state(false), fonts = $state(0)
  const phone = $derived(width < 900), inside = $derived(category >= 0)
  const whole = $derived.by(() => { const k = Math.min(width / WORLD.w, phone ? 9 : height / WORLD.h); return { k, x: width / 2 - 750 * k, y: phone ? 6 : 0 } })
  const cam = $derived.by(() => {
    if (!inside) return whole
    // Move in on one arm, and leave the right half for its list.
    const line = world.rest[category], xs = line.map((p) => p.x), ys = line.map((p) => p.y), x0 = Math.min(...xs) - 60, x1 = Math.max(...xs) + 60, y0 = Math.min(...ys) - 40, y1 = Math.max(...ys) + 60
    const room = phone ? width : width * 0.46, k = Math.min(room / (x1 - x0), height / (y1 - y0))
    return { k, x: room / 2 - ((x0 + x1) / 2) * k, y: height / 2 - ((y0 + y1) / 2) * k }
  })

  const ruler = document.createElement('canvas').getContext('2d')
  const measure = (text, size, weight) => { ruler.font = `${weight} ${size}px Geist, sans-serif`; return ruler.measureText(text).width }
  const map = $derived.by(() => {
    void fonts
    if (!width) return { heads: [], labels: [], seats: new Map() }
    const { k, x, y } = whole, corner = (left) => ({ name: 'panel', x: (left - x) / k, y: (height - PANEL - y) / k, w: 460 / k, h: PANEL / k })
    return layoutWorld(atlas, 1 / k, measure, phone ? [] : [corner(0), corner(width - 460)])
  })
  const unit = $derived(1 / whole.k)

  // What the company you point at is linked to, wherever that sits.
  const active = $derived(focus && !inside ? { c: atlas.byId.get(focus), ...map.seats.get(focus) } : null)
  const ties = $derived(active ? neighbours(atlas, focus).filter((n) => map.seats.has(n.company.id)).map((n) => ({ id: n.company.id, n, funds: n.links.some((l) => l.type === 'investment'), ...map.seats.get(n.company.id) })) : [])
  const linked = $derived(new Set(ties.map((t) => t.id)))
  let last = $state('nvidia')
  $effect(() => { if (focus) last = focus })
  const card = $derived(summary(atlas, evidence, last))
  const list = $derived(inside ? members(atlas, CATEGORIES[category].group) : [])
  const worth = (c) => { const v = atlas.series[c.id]?.valuation; return v ? money(v.at(-1).value) : null }

  const tags = {}, caps = [], strands = {}
  let sheet = $state(), mouse = null, seen = 0, dive = null, startle = 0, born = performance.now(), creature = null, wake = () => {}
  onMount(() => {
    document.fonts.load('600 16px Geist').then(() => document.fonts.ready).then(() => fonts++)
    if (still) return
    // Until you touch it, the octopus shows its own connections.
    let step = 0
    const timer = setInterval(() => {
      if (inside || phone || diving || document.hidden || performance.now() - seen < 7000 || (focus && !touring)) return
      touring = true; arm = null; focus = TOUR[step++ % TOUR.length]
    }, 4600)
    return () => clearInterval(timer)
  })
  $effect(() => { void category; untrack(() => { focus = null; arm = null; touring = false; seen = performance.now(); wake() }) })

  const local = (e) => { const b = e.currentTarget.getBoundingClientRect(); return { x: (e.clientX - b.left - cam.x) / cam.k, y: (e.clientY - b.top - cam.y) / cam.k } }
  function move(e) {
    if (e.pointerType !== 'mouse') return
    seen = performance.now(); mouse = local(e); wake()
    if (touring) { touring = false; focus = null }
    if (!e.target.closest('.tag, .cap')) arm = e.target.closest('.panel') ? null : creature?.armAt(mouse.x, mouse.y)?.arm ?? null
  }
  function click(e) {
    if (e.target.closest('a, button, .panel')) return
    const p = local(e), hit = creature?.armAt(p.x, p.y)
    if (Math.abs(p.x - 745) < 170 && p.y > 600 && p.y < 990) { startle = performance.now(); wake() }
    else if (hit) location.hash = `#/category/${CATEGORIES[hit.arm].slug}`
    else if (inside) location.hash = '#/arms'
  }
  function open(e, s) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || still || dive) return
    e.preventDefault(); diving = true; dive = { at: performance.now(), arm: s.arm, index: s.index, id: s.c.id }
  }
  const point = (id) => { touring = false; seen = performance.now(); arm = null; focus = id }

  function draw(canvas) {
    const it = creature = createCreature(canvas, world, still)
    if (!it) return
    let frame = 0, view = null, before = performance.now()
    function paint(now) {
      frame = 0
      const s = untrack(() => ({ cam, w: width, h: height, active, ties, map, category, arm }))
      const lit = s.category >= 0 ? s.category : s.active ? s.active.arm : s.arm
      const near = new Set(s.ties.map((t) => t.arm))
      const lines = it.move(now, { mouse, held: s.active?.arm ?? s.arm, tones: lit == null ? null : world.arms.map((_, i) => (i === lit ? 1 : s.active && near.has(i) ? 0.5 : s.category >= 0 ? 0.14 : 0.26)), born, startle })
      // Glide to where the camera should be.
      const glide = !view || still ? 1 : 1 - Math.exp(-Math.min(0.05, (now - before) / 1000) * 4.5)
      before = now
      view = view ? { k: view.k + (s.cam.k - view.k) * glide, x: view.x + (s.cam.x - view.x) * glide, y: view.y + (s.cam.y - view.y) * glide } : { ...s.cam }
      let shot = view
      if (dive) { const p = lines[dive.arm][dive.index], t = Math.min(1, (now - dive.at) / 750), k = view.k * (1 + 4.5 * t * t * t), hold = t * t * (3 - 2 * t); shot = { k, x: (view.x + p.x * view.k) * (1 - hold) + (s.w / 2) * hold - p.x * k, y: (view.y + p.y * view.k) * (1 - hold) + (s.h / 2) * hold - p.y * k } }
      it.draw(now, s.w, s.h, shot, s.active ? lines[s.active.arm][s.active.index] : mouse)
      if (sheet) sheet.style.transform = `translate(${shot.x}px,${shot.y}px) scale(${shot.k})`
      const ride = (el, a, index) => { const p = lines[a][index], q = world.rest[a][index]; if (el) { el.style.transform = `translate(${(p.x - q.x).toFixed(1)}px,${(p.y - q.y).toFixed(1)}px)`; el.style.setProperty('--in', Math.min(1, Math.max(0, (p.r / p.full) * 1.6 - 0.6)).toFixed(2)) } }
      for (const l of s.map.labels) ride(tags[l.c.id], l.arm, l.index)
      for (const h of s.map.heads) ride(caps[h.arm], h.arm, h.index)
      if (s.active) { const a = lines[s.active.arm][s.active.index]; for (const t of s.ties) { const b = lines[t.arm][t.index]; strands[t.id]?.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${((a.x + b.x) / 2 * 0.72 + 750 * 0.28).toFixed(1)} ${(Math.max(a.y, b.y) + Math.abs(a.x - b.x) * 0.16 + 24).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`) } }
      if (dive && now - dive.at > 750) { location.hash = `#/company/${dive.id}`; return }
      if (!still) frame = requestAnimationFrame(paint)
    }
    wake = () => { if (!frame) frame = requestAnimationFrame(paint) }
    $effect(() => { void [width, height, focus, arm, category, map]; wake() })
    return () => { cancelAnimationFrame(frame); wake = () => {}; frame = 1; it.end() }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<main class={['world', phone && 'phone', inside && 'inside', diving && 'diving', active && 'busy', arm !== null && !inside && 'arm']} onpointermove={move} onpointerleave={() => { mouse = null; arm = null; if (!touring) focus = null }} onclick={click}>
  <div class="sea" bind:clientWidth={width} bind:clientHeight={height}>
    {#if width}<canvas {@attach draw} aria-hidden="true"></canvas>{/if}
    <div class="sheet" bind:this={sheet} style="--u:{unit}px">
      <svg class="strands" aria-hidden="true">{#each ties as t (focus + t.id)}<path bind:this={strands[t.id]} class={[t.funds && 'funds']} pathLength="1" />{/each}</svg>
      <p class="mark" aria-hidden="true">AI</p>
      {#if !phone}
        {#each map.heads as h (h.slug)}
          <a bind:this={caps[h.arm]} class={['cap', (active ? active.arm : arm) === h.arm && 'on']} href="#/category/{h.slug}" style="left:{h.x}px;top:{h.y}px;width:{h.w}px" tabindex={inside ? -1 : 0} onpointerenter={() => { if (!touring) { arm = h.arm; focus = null } }}><b>{h.name}</b><small>{h.count} companies</small></a>
        {/each}
        {#each map.labels as l (l.c.id)}
          <a bind:this={tags[l.c.id]} class={['tag', `t${l.tier}`, l.right ? 'right' : 'left', focus === l.c.id && 'on', linked.has(l.c.id) && 'linked', arm === l.arm && 'mine']} href="#/company/{l.c.id}" tabindex={inside ? -1 : 0} style="left:{l.x}px;top:{l.y}px;width:{l.w}px;height:{l.h}px;font-size:{l.size}px;--lead:{l.lead}px"
            onclick={(e) => open(e, l)} onpointerenter={(e) => { if (e.pointerType === 'mouse') point(l.c.id) }} onpointerleave={() => (focus = null)} onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) point(l.c.id) }} onblur={() => (focus = null)}>
            <span>{l.name}{#if l.tier === 1}<small>{worth(l.c) ?? `${l.c.degree} links`}</small>{/if}</span></a>
        {/each}
      {/if}
    </div>
  </div>

  {#if inside}
    {@const now = CATEGORIES[category]}
    <section class="panel list">
      <p class="steps"><a href="#/arms">All eight arms</a>{#each CATEGORIES as c, i}<a href="#/category/{c.slug}" aria-current={i === category ? 'true' : undefined}>{c.name}</a>{/each}</p>
      <h1>{now.name}</h1>
      <p class="says">{now.says}. {list.length} companies, most linked first.</p>
      <ol class="lead-three">{#each list.slice(0, 3) as c (c.id)}<li><a href="#/company/{c.id}"><b>{shortName(c)}</b><span>{c.degree} links{worth(c) ? `, worth ${worth(c)}` : ''}</span></a></li>{/each}</ol>
      <ol class="others">{#each list.slice(3) as c (c.id)}<li><a href="#/company/{c.id}"><b>{shortName(c)}</b><span>{c.degree}</span></a></li>{/each}</ol>
    </section>
  {:else}
    <section class="panel intro">
      <h1>The AI industry, arm by arm</h1>
      <p>{map.seats.size} companies and investors. Each arm is a category.</p>
      <p class="heads"><span>Or see one company</span>{#each HEADS as h}<a href="#/octopus/{h}">{shortName(atlas.byId.get(h))}</a>{/each}</p>
    </section>
    <section class="panel proof">
      {#if arm !== null && !active}
        <h2>{CATEGORIES[arm].name}</h2>
        <p class="about">{CATEGORIES[arm].says}.</p>
        <p class="tie-line">Click the arm to see all {map.heads[arm]?.count} companies</p>
      {:else}
      <h2><a href="#/company/{card.company.id}">{shortName(card.company)}</a></h2>
      <p class="sum">{#if card.funds}<span class="funds">{card.funds} by investment</span>{/if}{#if card.other}<span class="else">{card.other} by other ties</span>{/if}</p>
      <p class="tie-line">{describe(atlas, card.tie.link)}</p>
      {#if card.tie.item.cited[0]}<p class="cited"><a href={card.tie.item.cited[0].url} target="_blank" rel="noreferrer">Source: {card.tie.item.cited[0].publisher || new URL(card.tie.item.cited[0].url).hostname}</a></p>{/if}
      {/if}
    </section>
    {#if phone}
      {#each CATEGORIES as c}
        {@const all = members(atlas, c.group)}
        <section class="group"><h2><a href="#/category/{c.slug}">{c.name}</a><small>{all.length} companies</small></h2>
          <p>{#each all.slice(0, 8) as m, i (m.id)}<a class={[i < 2 && 'big']} href="#/company/{m.id}">{shortName(m)}</a>{/each}{#if all.length > 8}<a class="more" href="#/category/{c.slug}">{all.length - 8} more</a>{/if}</p></section>
      {/each}
    {/if}
  {/if}
</main>

<style>
  .world { position: relative; height: calc(100vh - var(--bar)); min-height: 600px; overflow: hidden; }
  .sea, canvas { position: absolute; inset: 0; }
  canvas { width: 100%; height: 100%; }
  .sheet { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
  .mark { position: absolute; left: 550px; width: 392px; top: 742px; font-size: 176px; line-height: 1; font-weight: 700; letter-spacing: -0.02em; text-align: center; -webkit-text-stroke: 22px var(--paper); paint-order: stroke fill; pointer-events: none; user-select: none; }
  .strands { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; }
  .strands path { fill: none; stroke: var(--ink); stroke-width: calc(var(--u) * 1); opacity: 0.6; stroke-dasharray: 1; animation: reach 0.7s ease-out both; }
  .strands path.funds { stroke: var(--money); stroke-width: calc(var(--u) * 1.5); opacity: 0.95; }
  @keyframes reach { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }

  .cap, .tag { position: absolute; color: var(--ink); text-decoration: none; white-space: nowrap; opacity: var(--in, 1); }
  .cap { text-align: center; line-height: 1.15; }
  .cap b { display: block; font-size: calc(var(--u) * 21); font-weight: 650; letter-spacing: -0.02em; }
  .cap small { font-size: calc(var(--u) * 13); color: var(--muted); }
  .cap.on b, .cap:hover b { text-decoration: underline; text-decoration-thickness: calc(var(--u) * 2); text-underline-offset: calc(var(--u) * 4); }
  .tag { display: flex; align-items: flex-start; line-height: 1.2; }
  .tag::before { content: ''; flex: none; width: calc(var(--u) * 4); height: calc(var(--u) * 4); margin: 0.45em calc(var(--u) * 5) 0; border-radius: 50%; background: currentColor; }
  .tag::after { content: ''; position: absolute; top: calc(0.45em + var(--u) * 2); width: var(--lead); height: calc(var(--u) * 0.8); background: currentColor; opacity: 0.35; }
  .tag.right::after { right: 100%; }
  .tag.left::after { left: 100%; }
  .tag.left { flex-direction: row-reverse; text-align: right; }
  .t1, .t2 { font-weight: 600; }
  .t1 { letter-spacing: -0.01em; }
  .t3 { color: #cbc6b9; }
  .tag small { display: block; font-size: calc(var(--u) * 12.5); font-weight: 400; letter-spacing: 0; color: var(--muted); }
  .busy .tag:not(.on, .linked), .arm .tag:not(.mine) { color: #67635a; }
  .busy .tag:not(.on, .linked) small, .arm .tag:not(.mine) small { color: inherit; }
  .busy .linked { color: var(--ink); text-shadow: 0 0 calc(var(--u) * 3) var(--paper), 0 0 calc(var(--u) * 5) var(--paper), 0 0 calc(var(--u) * 7) var(--paper); }
  .tag.on span { background: var(--ink); color: var(--paper); box-shadow: 0 0 0 calc(var(--u) * 4) var(--ink); }
  .tag.on small { color: var(--paper); }
  .inside :is(.tag, .cap, .mark, .strands), .diving :is(.tag, .cap, .mark, .strands) { opacity: 0; pointer-events: none; transition: opacity 0.2s; }

  .panel { position: absolute; transition: opacity 0.3s; }
  .intro, .proof { bottom: 30px; width: 384px; }
  .intro { left: 40px; }
  .proof { right: 40px; min-height: 160px; }
  .intro h1 { font-size: clamp(32px, 2.9vw, 46px); line-height: 1.02; letter-spacing: -0.035em; }
  .intro p { margin-top: 16px; font-size: 16px; color: var(--muted); }
  .heads { display: flex; flex-wrap: wrap; gap: 6px 20px; }
  .heads span { width: 100%; font-size: 14px; }
  .heads a { font-size: 15px; color: var(--ink); }
  .proof h2 { font-size: 26px; }
  .proof h2 a { text-decoration: none; }
  .sum { display: flex; gap: 18px; margin: 10px 0 18px; font-size: 15px; }
  .sum span::before { content: ''; display: inline-block; width: 18px; height: 2px; margin-right: 7px; vertical-align: 4px; background: var(--ink); }
  .sum .funds::before { background: var(--money); }
  .about { margin: 6px 0 12px; font-size: 17px; color: var(--muted); }
  .tie-line { font-size: 16px; }
  .cited { margin-top: 6px; font-size: 14px; color: var(--muted); }
  .diving .panel { opacity: 0; }

  .list { right: 0; top: 0; bottom: 0; width: 54%; padding: 30px 48px 60px 90px; overflow-y: auto; background: linear-gradient(90deg, transparent, var(--paper) 80px); animation: arrive 0.5s 0.15s both; }
  @keyframes arrive { from { opacity: 0; transform: translateX(30px); } }
  .steps { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 14px; }
  .steps a { color: var(--muted); text-decoration: none; }
  .steps a:first-child { color: var(--ink); text-decoration: underline; }
  .steps a[aria-current], .steps a:hover { color: var(--ink); font-weight: 600; }
  .list h1 { margin-top: 30px; font-size: clamp(48px, 6.4vw, 96px); line-height: 0.95; letter-spacing: -0.045em; }
  .says { margin: 14px 0 28px; font-weight: 400; font-size: 17px; color: var(--muted); }
  .lead-three a { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; padding: 15px 0; border-top: 1px solid var(--edge); text-decoration: none; }
  .lead-three b { font-size: 28px; font-weight: 650; letter-spacing: -0.02em; }
  .lead-three span, .others span { color: var(--muted); }
  .others { columns: 3 170px; column-gap: 28px; margin-top: 12px; padding-top: 14px; border-top: 1px solid var(--edge); font-size: 15px; }
  .others a { display: flex; justify-content: space-between; gap: 10px; padding: 8px 0; text-decoration: none; break-inside: avoid; }
  .others b { font-weight: 400; }

  .phone { height: auto; min-height: 0; overflow: visible; }
  .phone .sea { position: relative; inset: auto; height: 54vw; overflow: hidden; }
  .phone.inside .sea { height: 62vw; }
  .phone .panel { position: static; width: auto; height: auto; padding: 14px 18px; overflow: visible; }
  .phone .list { background: none; }
  .phone .proof { border-top: 1px solid var(--rule); }
  .group { padding: 20px 18px; border-top: 1px solid var(--rule); }
  .group h2 { display: flex; align-items: baseline; justify-content: space-between; font-size: 26px; }
  .group h2 a { text-decoration: none; }
  .group small { font-size: 14px; font-weight: 400; letter-spacing: 0; color: var(--muted); }
  .group p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 16px; margin-top: 8px; }
  .group p a { padding: 4px 0; font-size: 15px; color: #cbc6b9; text-decoration: none; }
  .group p .big { font-size: 19px; font-weight: 600; color: var(--ink); }
  .group p .more { color: var(--muted); text-decoration: underline; }
  @media (prefers-reduced-motion: reduce) { .strands path, .list { animation: none; } }
</style>
