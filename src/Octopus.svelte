<script>
  import { untrack } from 'svelte'
  import { SHAPES, describe, evidenceDate, money } from './lib/atlas.js'
  import { createCreature } from './lib/creature.js'
  import { SIZE, single } from './lib/octopus.js'
  import Quote from './Quote.svelte'
  let { atlas, evidence, id } = $props()
  const HEADS = ['nvidia', 'openai', 'anthropic', 'tencent', 'andreessen-horowitz']
  // Short names keep the labels clear of the next arm.
  const SHORT = { 'Model labs': 'AI lab', 'Chips & hardware': 'Chips', 'Cloud & data': 'Cloud', 'Robotics & vehicles': 'Robotics', Applications: 'Apps', Investors: 'Investor' }
  const { rest: armRest, thickness } = single
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let focus = $state(null), diving = $state(false), width = $state(0), height = $state(0)
  const head = $derived(atlas.byId.get(id)), title = $derived(head.name.replace(/ \(.*/, ''))
  const small = $derived(width < 900)
  const cam = $derived.by(() => {
    if (small) { const k = width / 1390; return { k, x: width / 2 - 750 * k, y: 8 } }
    const k = Math.max(0.62, Math.min(1.3, width / SIZE.w, height / SIZE.h)); return { k, x: (width - SIZE.w * k) / 2, y: 0 }
  })

  // The arms are what it funds. A company that mostly receives money shows its backers.
  const view = $derived.by(() => {
    const all = atlas.linksOf.get(id).filter((l) => l.type === 'investment'), out = all.filter((l) => l.from === id), into = all.filter((l) => l.to === id)
    const funds = out.length >= into.length, links = funds ? out : into
    const list = links.map((l) => ({ l, c: atlas.byId.get(funds ? l.to : l.from) })).sort((a, b) => b.c.degree - a.c.degree).slice(0, 24)
    return { funds, total: links.length, list }
  })
  // Keep each category together, then share the companies out over eight arms.
  const spots = $derived.by(() => {
    const by = Object.values(Object.groupBy(view.list, (x) => x.c.group)).sort((a, b) => b.length - a.length).flat()
    const arms = Array.from({ length: 8 }, (_, k) => by.slice(Math.round((k * by.length) / 8), Math.round(((k + 1) * by.length) / 8)))
    const placed = [], out = []
    const hit = (b) => placed.some((p) => b.x < p.x + p.w + 6 && p.x < b.x + b.w + 6 && b.y < p.y + p.h + 6 && p.y < b.y + b.h + 6)
    const covers = (b, own) => armRest.reduce((sum, line, a) => { let n = 0; line.forEach((p, i) => { const r = thickness(a, i / line.length) * 0.9 + (a === own ? 0 : 8); if (p.x > b.x - r && p.x < b.x + b.w + r && p.y > b.y - r && p.y < b.y + b.h + r) n++ }); return sum + n }, 0)
    arms.forEach((list, arm) => list.forEach((x, k) => {
      const line = armRest[arm], name = x.c.name.replace(/ \(.*/, ''), w = Math.max(name.length * 7.7, detail(x.c).length * 7) + 28, h = 38
      const want = list.length === 1 ? 0.6 : 0.4 + (k / (list.length - 1)) * 0.42
      let best = null, least = Infinity
      for (const d of [0, 0.03, -0.03, 0.06, -0.06, 0.09, -0.09, 0.13, -0.13, 0.18, -0.18, 0.24, -0.24, -0.3, -0.36]) {
        const t = Math.min(0.86, want + d), index = Math.floor(t * (line.length - 1)), p = line[index], gap = thickness(arm, t) + 8
        for (const right of [false, true]) {
          const b = { x: right ? p.x + gap : p.x - gap - w, y: p.y - h / 2, w, h, right, index }
          if (b.x < 4 || b.x + w > SIZE.w - 4 || b.y < 4 || hit(b)) continue
          // Prefer a place that hides as little of the octopus as possible.
          const cost = covers(b, arm) * 3 + Math.abs(d) * 25
          if (cost < least) { best = b; least = cost }
        }
      }
      if (best) { placed.push(best); out.push({ ...x, ...best, arm, name }) }
    }))
    return out
  })
  const active = $derived(spots.find((s) => s.c.id === focus) ?? null)
  const best = (l) => l.evidence.map((i) => evidence[i]).toSorted((a, b) => !!b.quote - !!a.quote || evidenceDate(b) - evidenceDate(a))[0]
  // The evidence stays on the last company you pointed at.
  let last = $state(null)
  $effect(() => { if (focus) last = focus })
  const shown = $derived(active ?? spots.find((s) => s.c.id === last) ?? spots.find((s) => best(s.l).quote && best(s.l).cited.length) ?? spots[0])
  function detail(c) { return atlas.series[c.id]?.valuation ? money(atlas.series[c.id].valuation.at(-1).value) : SHORT[c.group] ?? c.group }

  const tags = {}
  let mouse = null, dive = null, startle = 0, born = 0, wake = () => {}
  $effect(() => { void id; untrack(() => { born = performance.now(); focus = null; last = null; wake() }) })

  function open(e, s) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
    e.preventDefault()
    if (still || dive) { location.hash = `#/company/${s.c.id}`; return }
    // Swim into the arm, then show that company's page.
    diving = true; dive = { at: performance.now(), arm: s.arm, index: s.index, id: s.c.id }
  }
  function nearest(x, y) {
    const found = creature?.armAt(x, y)
    return found ? (spots.filter((s) => s.arm === found.arm).sort((a, b) => Math.abs(a.index - found.index) - Math.abs(b.index - found.index))[0] ?? null) : null
  }
  const local = (e) => { const b = e.currentTarget.getBoundingClientRect(); return { x: (e.clientX - b.left - cam.x) / cam.k, y: (e.clientY - b.top - cam.y) / cam.k } }
  function move(e) {
    mouse = local(e); wake()
    if (e.target.closest('.tag')) return
    focus = nearest(mouse.x, mouse.y)?.c.id ?? null
  }
  function click(e) {
    if (e.target.closest('a, button')) return
    const p = local(e), s = nearest(p.x, p.y)
    if (s && (e.pointerType === 'mouse' || focus === s.c.id)) return open(e, s)
    if (s) { focus = s.c.id; return }
    // Poke the body and it flinches.
    if (Math.abs(p.x - 745) < 170 && p.y > 560 && p.y < 990) { startle = performance.now(); wake() }
  }

  let creature = null
  function draw(canvas) {
    const it = creature = createCreature(canvas, single, still)
    if (!it) return
    let frame = 0
    function paint(now) {
      frame = 0
      const { active: a, cam: c, w, h } = untrack(() => ({ active, cam, w: width, h: height }))
      const lines = it.move(now, { mouse, held: a?.arm, tones: a && single.arms.map((_, i) => (i === a.arm ? 1 : 0.24)), born, startle })
      let view = c
      if (dive) { const p = lines[dive.arm][dive.index], t = Math.min(1, (now - dive.at) / 750), k = c.k * (1 + 4.5 * t * t * t), hold = t * t * (3 - 2 * t); view = { k, x: (c.x + p.x * c.k) * (1 - hold) + (w / 2) * hold - p.x * k, y: (c.y + p.y * c.k) * (1 - hold) + (h / 2) * hold - p.y * k } }
      it.draw(now, w, h, view, a ? lines[a.arm][a.index] : mouse)
      // Names ride on the arms.
      for (const s of untrack(() => spots)) { const el = tags[s.c.id], p = lines[s.arm][s.index], q = armRest[s.arm][s.index]; if (el) { el.style.transform = `translate(${(p.x - q.x).toFixed(1)}px,${(p.y - q.y).toFixed(1)}px)`; el.style.setProperty('--in', Math.min(1, Math.max(0, p.r / p.full * 1.6 - 0.6)).toFixed(2)) } }
      if (dive && now - dive.at > 750) { location.hash = `#/company/${dive.id}`; return }
      if (!still) frame = requestAnimationFrame(paint)
    }
    wake = () => { if (!frame) frame = requestAnimationFrame(paint) }
    $effect(() => { void [width, height, focus, id]; wake() })
    return () => { cancelAnimationFrame(frame); wake = () => {}; frame = 1; it.end() }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<main class={['octopus', small && 'phone', diving && 'diving', active && 'dim']} onpointermove={move} onpointerleave={() => { mouse = null; focus = null }} onclick={click}>
  <div class="sea" style:height={small ? `${cam.k * SIZE.h + 10}px` : null} bind:clientWidth={width} bind:clientHeight={height}>
    {#key id}{#if width}<canvas {@attach draw} aria-hidden="true"></canvas>{/if}{/key}
    <div class="sheet" style="width:{SIZE.w}px;height:{SIZE.h}px;transform:translate({cam.x}px,{cam.y}px) scale({cam.k})">
      <h1 style="font-size:{Math.min(92, 620 / title.length + 14)}px"><span>{title}</span></h1>
      {#if !small}
        {#each spots as s (s.c.id)}
          <a bind:this={tags[s.c.id]} class={['tag', s.right ? 'right' : 'left', active === s && 'on']} href="#/company/{s.c.id}" style="left:{s.x}px;top:{s.y}px;width:{s.w}px;height:{s.h}px" onclick={(e) => open(e, s)} onpointerenter={() => (focus = s.c.id)} onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) focus = s.c.id }} onblur={() => (focus = null)}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d={SHAPES[s.c.group]} /></svg><span><b>{s.name}</b><small>{detail(s.c)}</small></span></a>
        {/each}
      {/if}
    </div>
  </div>
  <div class="claim">
    <p class="big">{view.funds ? `Has funded ${view.total} companies` : `Has ${view.total} backers`}</p>
    <p>{spots.length < view.total ? `The ${spots.length} best connected are shown. ` : ''}An investment is a stake, not control.</p>
    <nav aria-label="Choose the octopus">{#each HEADS as h}<a href="#/octopus/{h}" aria-current={h === id ? 'true' : undefined}>{atlas.byId.get(h).name}</a>{/each}</nav>
  </div>
  {#if shown}<div class="proof-note"><p class="says">{describe(atlas, shown.l)}</p><Quote item={best(shown.l)} companies={[head, shown.c]} /></div>{/if}
  {#if small}<ul class="catch">{#each spots as s (s.c.id)}<li><a href="#/company/{s.c.id}"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d={SHAPES[s.c.group]} /></svg><b>{s.name}</b><small>{detail(s.c)}</small></a></li>{/each}</ul>{/if}
</main>

<style>
  .octopus { position: relative; height: calc(100vh - var(--bar)); min-height: 640px; overflow: hidden; }
  .sea { position: absolute; inset: 0; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .sheet { position: absolute; left: 0; top: 0; transform-origin: 0 0; transition: opacity 0.3s; }
  h1 { position: absolute; left: 0; right: 0; top: 700px; line-height: 1; font-weight: 700; letter-spacing: -0.02em; text-align: center; pointer-events: none; }
  h1 span { display: inline-block; min-width: 420px; padding: 6px 22px 14px; background: var(--paper); }
  .tag { position: absolute; display: flex; align-items: center; gap: 7px; color: inherit; text-decoration: none; opacity: var(--in, 1); }
  .tag.left { flex-direction: row-reverse; text-align: right; }
  .tag span { padding: 2px 5px; text-shadow: 0 0 3px var(--paper), 0 0 3px var(--paper), 0 0 5px var(--paper), 0 0 7px var(--paper), 0 0 9px var(--paper); line-height: 1.15; white-space: nowrap; }
  .tag b { display: block; font-size: 15px; font-weight: 600; }
  .tag small { font-size: 12.5px; color: var(--muted); }
  svg { flex: none; fill: var(--ink); }
  .dim .tag:not(.on) span, .dim .tag:not(.on) svg { opacity: 0.4; }
  .tag.on span { background: var(--ink); color: var(--paper); text-shadow: none; }
  .tag.on small { color: var(--paper); }
  .claim, .proof-note { position: absolute; bottom: 5vh; width: min(350px, 26vw); transition: opacity 0.3s; }
  .claim { left: max(32px, 9vw); }
  .proof-note { right: max(32px, 9vw); min-height: 212px; }
  .proof-note :global(.cite:nth-child(n + 2)) { display: none; }
  .claim .big { font-size: 32px; font-weight: 650; line-height: 1.1; letter-spacing: -0.02em; margin-bottom: 8px; color: var(--ink); }
  .claim p { color: var(--muted); }
  nav { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
  nav a { padding: 7px 13px; border: 1px solid var(--edge); font-size: 14px; color: inherit; text-decoration: none; }
  nav a[aria-current], nav a:hover { background: var(--ink); color: var(--paper); }
  .diving :is(.sheet, .claim, .proof-note) { opacity: 0; }
  .phone { height: auto; overflow: visible; }
  .phone .sea { position: relative; inset: auto; overflow: hidden; }
  .phone canvas { touch-action: pan-y; }
  .phone .claim, .phone .proof-note { position: static; width: auto; min-height: 0; padding: 12px 16px; }
  .catch li { border-top: 1px solid var(--rule); }
  .catch a { display: flex; align-items: center; gap: 12px; padding: 13px 16px; text-decoration: none; }
  .catch small { margin-left: auto; color: var(--muted); }
</style>
