<script module>
  // Where you were, so that coming back from a company's page keeps your place.
  const me = $state({ scene: 0, found: [[], [], []], missed: [[], [], []], tab: 'top', sheet: 0 })
</script>

<script>
  // The landing page: a guessing game with the octopus, then every company to
  // play with. Nothing scrolls: names swim in and out around it.
  import { onMount, untrack } from 'svelte'
  import { fly } from 'svelte/transition'
  import { describe, neighbours, summary } from './lib/atlas.js'
  import { HANDS, HUB, choose, stretch } from './lib/grab.js'
  import { createInk } from './lib/ink.js'
  import { EYES, finish, poseBody } from './lib/octopus.js'
  import { quiz } from './lib/stories.js'
  import { CATEGORIES, members, shortName } from './lib/world.js'
  let { atlas, evidence } = $props()
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  // svelte-ignore state_referenced_locally
  const everyone = atlas.companies.filter((c) => c.degree).sort((a, b) => b.degree - a.degree || a.name.localeCompare(b.name))
  const TABS = [{ slug: 'top', name: 'Most connected', list: everyone.slice(0, 56) }, ...CATEGORIES.map((c) => ({ ...c, list: members(atlas, c.group) }))]
  const mix = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
  // svelte-ignore state_referenced_locally
  const ROUNDS = quiz(atlas).map((r) => ({ ...r, names: mix([...r.right, ...r.wrong]) }))
  let hover = $state(null), auto = $state('nvidia'), talk = $state(null), arms = $state(Array(8).fill(null)), width = $state(0), height = $state(0), top = $state(64)
  const phone = $derived(width < 900), scale = $derived(phone ? 0.27 : Math.max(0.32, Math.min(0.5, width / 3400)))
  const round = $derived(ROUNDS[me.scene] ?? null), found = $derived(me.found[me.scene] ?? []), missed = $derived(me.missed[me.scene] ?? [])
  const done = $derived(!!round && found.length === round.right.length)
  const playing = $derived(!!round)

  // Free play: one screenful of names at a time.
  const tab = $derived(TABS.find((t) => t.slug === me.tab))
  // Fill both columns line by line and start a new sheet when either is full.
  function paginate(list) {
    if (phone) { const n = Math.max(8, Math.floor((height - 330) / 40) * 2); return Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n)) }
    const wide = (width - 2 * Math.max(36, width * 0.04) - Math.max(400, width * 0.3)) / 2, tall = height - 58 - 42 - 16, out = []
    let sheet = [], cols
    const fresh = () => { sheet = []; cols = [0, 1].map(() => ({ x: 0, y: 0, line: 0 })); out.push(sheet) }
    fresh()
    for (const c of list) {
      const n = sheet.length, first = out.length === 1, [font, line] = first && n < 4 ? [32, 70] : first && n < 12 ? [21, 57] : [16, 51]
      const w = shortName(c).length * font * 0.56 + 12
      let col = { ...cols[n % 2] }
      if (col.x && col.x + w > wide) col = { x: 0, y: col.y + col.line, line: 0 }
      col.x += w + 36; col.line = Math.max(col.line, line)
      if (n && col.y + col.line - 26 > tall) { fresh(); col = { x: w + 36, y: 0, line: 51 }; cols[0] = col } else cols[n % 2] = col
      sheet.push(c)
    }
    return out
  }
  const pages = $derived(paginate(tab.list)), sheets = $derived(pages.length), sheet = $derived(Math.min(me.sheet, sheets - 1))
  const names = $derived(round ? round.names : pages[sheet].map((c) => c.id))
  const halves = $derived([names.filter((_, i) => i % 2 === 0), names.filter((_, i) => i % 2 === 1)])
  const view = $derived(round ? round.slug : `${me.tab} ${sheet} ${names.length}`)
  const size = (id) => { const i = sheet ? 99 : names.indexOf(id); return round ? 'big' : i < 4 ? 'big' : i < 12 ? 'mid' : 'low' }

  const focus = $derived(round ? hover ?? talk : hover ?? auto)
  const card = $derived(round ? null : summary(atlas, evidence, focus))
  const ties = $derived(new Map(round ? [] : neighbours(atlas, focus).map((n) => [n.company.id, n.links.some((l) => l.type === 'investment') ? 'funds' : 'other'])))
  // In the game the arms keep what you found, and one reaches for what you point at.
  const order = $derived(round ? [...found, ...(hover && !found.includes(hover) && !missed.includes(hover) ? [hover] : [])] : [focus, ...neighbours(atlas, focus).map((n) => n.company).sort((a, b) => b.degree - a.degree).map((c) => c.id)])
  const held = $derived(new Set(arms.filter((a) => a?.onPage).map((a) => a.id)))
  const said = $derived(round ? (hover && (found.includes(hover) || missed.includes(hover)) ? hover : talk) : null)
  const proofs = $derived(said ? round.proof(said).slice(0, 2).map((l) => ({ l, cited: l.evidence.map((i) => evidence[i].cited[0]).find(Boolean), page: evidence[l.evidence[0]].pageUrl })) : [])
  const host = (u) => new URL(u).hostname.replace(/^www\./, '')
  const middle = $derived(round ? 0.48 : 0.44)

  let page = $state(), spots = new Map(), tags = [], seen = [], recent = [], mouse = null, centre = null, left = 0, wake = () => {}
  let startle = -1e9, nope = -1e9, bits = [], drag = null
  const off = { x: 0, y: 0 }, speed = { x: 0, y: 0 }
  const hubAt = () => (phone ? { x: width / 2, y: height - 190 } : { x: width / 2, y: height * middle })

  // Look at where the names are, then let the arms choose among them.
  function look() {
    if (!page || !width) return
    const hub = hubAt()
    seen = []; spots.clear()
    for (const el of page.querySelectorAll('[data-id]')) {
      const b = el.getBoundingClientRect(), side = phone ? (b.left + b.width / 2 < hub.x ? 'left' : 'right') : el.dataset.side
      seen.push({ id: el.dataset.id, side, y: (b.top + b.height / 2 - top - hub.y) / scale }); spots.set(el.dataset.id, el)
    }
    if (!round && !hover && !seen.some((s) => s.id === auto)) next()
    const now = choose(order, seen).map((a) => (a && !a.onPage && (phone || round) ? null : a))
    if (JSON.stringify(now) !== JSON.stringify(arms)) arms = now
    wake()
  }
  // Left alone, it picks another company with plenty of links.
  function next() {
    const fresh = seen.filter((s) => !recent.includes(s.id)).map((s) => atlas.byId.get(s.id)).sort((a, b) => b.degree - a.degree).slice(0, 5)
    if (!fresh.length) { recent = recent.slice(-2); return }
    auto = fresh[Math.floor(Math.random() * fresh.length)].id
    recent = [...recent, auto].slice(-12)
  }
  $effect(() => { void [focus, width, height, view, found.length, missed.length]; untrack(look) })
  onMount(() => {
    top = page.offsetTop
    document.fonts.ready.then(look)
    // Names drift in for a moment after each change, so look again once they rest.
    const timer = setInterval(() => { if (!document.hidden) { if (!still && !untrack(() => round) && !hover && performance.now() - left > 2500) next(); look() } }, 3600)
    return () => clearInterval(timer)
  })

  // A puff of ink, or bubbles, from a point.
  function puff(x, y, n, force, big) {
    if (still) return
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = force * (0.25 + Math.random()), long = 0.7 + Math.random() * 0.9; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.2, r: big * (0.4 + Math.random()), life: long, long }) }
    wake()
  }
  function guess(id) {
    talk = id
    if (done || found.includes(id) || missed.includes(id)) return
    const b = spots.get(id)?.getBoundingClientRect()
    if (round.right.includes(id)) {
      me.found[me.scene] = [...found, id]
      if (b) puff(b.left + b.width / 2, b.top + b.height / 2 - top, 22, 150, 3.5)
      if (me.found[me.scene].length === round.right.length && centre) puff(centre.x, centre.y, 130, 620, 5)
    } else {
      me.missed[me.scene] = [...missed, id]; nope = performance.now()
      if (centre) puff(centre.x, centre.y + 90 * scale, 70, 330, 9)
    }
  }
  function reveal() { me.found[me.scene] = [...round.right]; talk = round.right[0]; if (centre) puff(centre.x, centre.y, 90, 520, 5) }
  // Every change of scene makes it pull its arms in, then reach out again.
  function go(change) { hover = null; talk = null; recent = []; startle = performance.now() - 250; change(); if (centre) puff(centre.x, centre.y, 30, 260, 4); wake() }
  const open = (slug) => go(() => { me.scene = ROUNDS.length; me.tab = slug; me.sheet = 0 })
  const again = () => go(() => { me.scene = 0; me.found = [[], [], []]; me.missed = [[], [], []] })
  function surprise() {
    const c = mix(everyone.filter((x) => x.degree > 2 && x.id !== auto))[0], t = TABS.find((x) => x.group === c.group)
    go(() => { me.tab = t.slug; me.sheet = 0 })
    // Once the new tab's page size is known, turn to the page the company is on.
    queueMicrotask(() => { me.sheet = Math.max(0, pages.findIndex((p) => p.includes(c))); auto = c.id; left = performance.now() + 3000 })
  }
  const point = (e, id) => { if (!drag && (e.pointerType === 'mouse' || e.type === 'focus')) hover = id }
  const leave = () => { if (hover && !round) { auto = hover; left = performance.now() } hover = null }

  // Pick the octopus up and let it go.
  function down(e) {
    if (e.target.closest('a, button') || e.button || !centre) return
    const x = e.clientX - centre.x, y = e.clientY - top - centre.y
    if (Math.abs(x) > 190 * scale || y < -60 * scale || y > 410 * scale) return
    drag = { x: e.clientX - off.x, y: e.clientY - off.y, from: [e.clientX, e.clientY], t: performance.now() }
    page.setPointerCapture(e.pointerId); page.classList.add('dragging')
  }
  function move(e) {
    mouse = e.pointerType === 'mouse' || drag ? { x: e.clientX, y: e.clientY - top } : null
    if (!drag) return
    const x = e.clientX - drag.x, y = e.clientY - drag.y, now = performance.now(), dt = Math.max(0.008, (now - drag.t) / 1000)
    speed.x = speed.x * 0.6 + ((x - off.x) / dt) * 0.4; speed.y = speed.y * 0.6 + ((y - off.y) / dt) * 0.4
    off.x = x; off.y = y; drag.t = now; wake()
  }
  function up(e) {
    if (!drag) return
    // A tap is a poke: it flinches and blows bubbles.
    if (Math.hypot(e.clientX - drag.from[0], e.clientY - drag.from[1]) < 5) { startle = performance.now(); if (centre) puff(centre.x, centre.y - 40 * scale, 26, 240, 4) }
    for (const n of ['x', 'y']) speed[n] = Math.max(-2600, Math.min(2600, speed[n]))
    drag = null; page.classList.remove('dragging')
    if (e.pointerType !== 'mouse') mouse = null
  }

  function draw(canvas) {
    const pen = createInk(canvas)
    if (!pen) return
    const tips = HANDS.map(() => null), curls = HANDS.map(() => 1), gaze = [0, 0]
    let frame = 0, before = performance.now(), dizzy = 0, lean = 0, light = 0, level = null, blinkAt = before + 2000
    function paint(now) {
      frame = 0
      const s = untrack(() => ({ w: width, h: height, k: scale, arms, focus, bar: page.offsetTop })), dt = Math.min(0.05, (now - before) / 1000), time = still ? 1 : now / 1000
      before = now
      const ease = (rate) => (still ? 1 : 1 - Math.exp(-dt * rate))
      // It leans towards the mouse, swings back after a drag, and shakes its head at a wrong guess.
      if (!drag) for (const n of ['x', 'y']) { const pull = -off[n] * 55 - speed[n] * 6.5; speed[n] += pull * dt; off[n] += speed[n] * dt; if (still) off[n] = 0 }
      dizzy = still ? 0 : Math.max(0, 1 - (now - nope) / 700)
      const rest = untrack(hubAt)
      level = level === null ? rest.y : level + (rest.y - level) * ease(3)
      lean += ((mouse ? Math.max(-26, Math.min(26, (mouse.x - rest.x) * 0.05)) : 0) - lean) * ease(3)
      light += ((mouse ? 0.4 : 0) - light) * ease(5)
      const hub = { x: rest.x + lean + off.x + Math.sin(time * 0.6) * 4 + Math.sin(now / 38) * 15 * dizzy, y: level + off.y + Math.sin(time * 1.1) * 6 }
      const scared = still ? 0 : Math.max(0, 1 - (now - startle) / 1100)
      pen.begin(s.w, s.h, { x: 0, y: 0, k: 1 }, mouse ? [mouse.x, mouse.y, light] : [0, 0, 0])
      bits = bits.filter((b) => (b.life -= dt) > 0)
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - dt * 2.2; b.vy *= 1 - dt * 2.2 }
      pen.specks(bits.map((b) => [b.x, b.y, b.r * (1.6 - b.life / b.long), Math.min(1, b.life / b.long) * 0.8]))
      centre = hub
      let watch = mouse
      const lines = HANDS.map(([hx, hy], i) => {
        const a = s.arms[i], el = a?.onPage && spots.get(a.id)
        let to = { x: hub.x + hx * s.k * (a ? 1 : 0.8), y: hub.y + hy * s.k + Math.sin(time * 0.9 + i * 1.7) * 7 }
        if (el?.isConnected) { const b = el.getBoundingClientRect(); to = { x: i < 4 ? b.right + 13 : b.left - 13, y: b.top + b.height / 2 - s.bar }; if (a.id === s.focus) watch = to }
        if (scared > 0.25) to = { x: hub.x + hx * s.k * 0.45, y: hub.y + hy * s.k * 0.5 }
        const tip = (tips[i] ??= { x: hub.x + hx * s.k * 0.3, y: hub.y + hy * s.k * 0.3 }), rate = ease(scared > 0.25 ? 12 : 5.2 - (i % 4) * 0.5)
        tip.x += (to.x - tip.x) * rate; tip.y += (to.y - tip.y) * rate
        curls[i] += ((el ? 0.42 : 1) - curls[i]) * ease(5)
        const tag = tags[i]
        if (tag) tag.style.transform = `translate(${tip.x.toFixed(1)}px,${tip.y.toFixed(1)}px)`
        return stretch(i, hub, s.k, tip, time, curls[i])
      })
      for (const i of [0, 7, 1, 6, 2, 5, 3, 4]) pen.limb(lines[i], { seed: i * 17 + 3, side: i % 2 ? 1 : -1, cell: 5.5, tone: s.arms[i] || playing ? 1 : 0.62 })
      const at = (p) => ({ x: hub.x + (p.x - HUB.x) * s.k, y: hub.y + (p.y - HUB.y) * s.k, r: p.r * s.k * (1 + scared * 0.12) })
      pen.limb(finish(poseBody(time).map(at)), { seed: 91, cell: 6.5, body: true, fade: 74 * s.k })
      if (now > blinkAt + 220) blinkAt = now + 2200 + Math.random() * 4000
      const shut = still ? 0 : Math.max(scared > 0.4 ? 1 : 0, now > blinkAt ? Math.sin(((now - blinkAt) / 220) * Math.PI) : 0)
      EYES.forEach(([x, y], i) => {
        const e = at({ x, y, r: 29 }), dx = watch ? watch.x - e.x : 0, dy = watch ? watch.y - e.y : 0, far = Math.hypot(dx, dy) + 60
        if (!i) { gaze[0] += (dx / far - gaze[0]) * ease(7); gaze[1] += (dy / far - gaze[1]) * ease(7) }
        pen.eye(e.x, e.y, e.r, gaze, 1 - shut)
      })
      if (!still) frame = requestAnimationFrame(paint)
    }
    wake = () => { if (!frame) frame = requestAnimationFrame(paint) }
    $effect(() => { void [width, height, arms]; wake() })
    return () => { cancelAnimationFrame(frame); wake = () => {}; frame = 1; pen.end() }
  }
</script>

<svelte:window onresize={() => (top = page.offsetTop)} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<main class={['landing', phone && 'phone', round ? 'game' : 'free', hover && !round && 'pointing']} bind:this={page} style="height:calc(100dvh - {top}px)" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onpointerleave={() => { if (!drag) mouse = null }}>
  <div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
    {#if width}<canvas {@attach draw} aria-hidden="true"></canvas>{/if}
    {#each arms as a, i}{#if a && !a.onPage}{#key a.id}<a bind:this={tags[i]} class={['hand', ties.get(a.id)]} href="#/company/{a.id}"><span>{shortName(atlas.byId.get(a.id))}</span></a>{/key}{/if}{/each}
  </div>

  {#if round}
    <div class="head">
      <h1>{done ? round.title : round.ask}</h1>
      <p>{#if done}Counted from public sources. <a href={round.more.href}>{round.more.text}</a>{:else if round.right.length > 1}Feed it the right names: {found.length} of {round.right.length} found{:else}Feed it one name{/if}</p>
    </div>
  {:else}
    <div class="head"><h1>{me.tab === 'top' ? `Play with ${everyone.length} companies` : tab.name}</h1>{#if tab.says}<p>{tab.says}</p>{/if}</div>
  {/if}

  {#key view}
    {#each halves as half, k}
      <ul class={k ? 'right' : 'left'}>
        {#each half as id, i (id)}
          <li in:fly|global={{ x: still || phone ? 0 : k ? -160 : 160, y: phone && !still ? 90 : 0, duration: still ? 0 : 520, delay: still ? 0 : 60 + i * 28 }}>
            <div class="bob" style="animation-delay:{-((i * 1.7 + k * 0.9) % 5)}s">
              {#if round}
                <button class={['name', 'big', found.includes(id) && 'held funds', missed.includes(id) && 'nope', done && !found.includes(id) && 'nope']} data-id={id} data-side={k ? 'right' : 'left'} onclick={() => guess(id)}
                  onpointerenter={(e) => point(e, id)} onpointerleave={leave} onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) point(e, id) }} onblur={leave}>{shortName(atlas.byId.get(id))}{#if round.note && (done || missed.includes(id))}<small>{round.note(id)}</small>{/if}</button>
              {:else}
                <a class={['name', size(id), focus === id && 'focus', ties.get(id), held.has(id) && 'held']} data-id={id} data-side={k ? 'right' : 'left'} href="#/company/{id}" draggable="false"
                  onpointerenter={(e) => point(e, id)} onpointerleave={leave} onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) point(e, id) }} onblur={leave}>{shortName(atlas.byId.get(id))}</a>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    {/each}
  {/key}

  <div class="card" aria-live="polite" style="top:{phone ? height - 74 : height * middle + 412 * scale}px">
    {#if round}
      {#if said && !round.right.includes(said)}<p class="line">{round.miss(said)}</p>
      {:else if said && (found.includes(said))}
        {#each proofs as p (p.l.from + p.l.to)}<p class="line">{describe(atlas, p.l)}{#if p.cited || p.page}<a href={p.cited?.url ?? p.page} target="_blank" rel="noreferrer">{p.cited ? p.cited.publisher || host(p.cited.url) : 'Wikipedia'}</a>{/if}</p>{/each}
      {/if}
    {:else}
      <h2><a href="#/company/{focus}">{shortName(card.company)}</a></h2>
      <p class="sum">{#if card.funds}<span class="funds">{card.funds} by investment</span>{/if}{#if card.other}<span>{card.other} by other ties</span>{/if}</p>
    {/if}
  </div>

  <nav class="bar" aria-label="On this page">
    {#if round}
      <span>Round {me.scene + 1} of {ROUNDS.length}</span>
      {#if done}<button class="solid" onclick={() => (me.scene + 1 < ROUNDS.length ? go(() => me.scene++) : open('top'))}>{me.scene + 1 < ROUNDS.length ? 'Next round' : 'Play with all companies'}</button>
      {:else}<button onclick={reveal}>Show the answer</button>{/if}
      {#if !done || me.scene + 1 < ROUNDS.length}<button onclick={() => open('top')}>Skip to all companies</button>{/if}
    {:else}
      {#if width < 1240}<select aria-label="Category" value={me.tab} onchange={(e) => open(e.currentTarget.value)}>{#each TABS as t}<option value={t.slug}>{t.name}</option>{/each}</select>
      {:else}{#each TABS as t (t.slug)}<button aria-current={me.tab === t.slug ? 'true' : undefined} onclick={() => open(t.slug)}>{t.name}</button>{/each}{/if}
      {#if sheets > 1}<button class="more" onclick={() => go(() => (me.sheet = (sheet + 1) % sheets))}>More ({sheet + 1} of {sheets})</button>{/if}
      <button class="solid" onclick={surprise}>Surprise me</button>
      <button onclick={again}>{phone ? 'Quiz' : 'Quiz again'}</button>
    {/if}
  </nav>
</main>

<style>
  .landing { position: relative; display: grid; grid-template: auto 1fr / 1fr 1fr; column-gap: max(400px, 30vw); min-height: 520px; padding: 0 max(36px, 4vw) 64px; overflow: hidden; touch-action: pinch-zoom; user-select: none; }
  .landing:global(.dragging) { cursor: grabbing; }
  .stage { position: absolute; inset: 0; pointer-events: none; }
  .stage a { pointer-events: auto; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; }

  .head { position: relative; grid-column: 1 / -1; justify-self: center; padding-top: 34px; text-align: center; pointer-events: none; }
  .head a { pointer-events: auto; }
  .head p { margin-top: 12px; font-size: 17px; color: var(--muted); }
  .head a { color: var(--ink); }
  .game h1 { max-width: 26ch; font-size: clamp(36px, 3.9vw, 62px); line-height: 1.03; letter-spacing: -0.04em; }
  .free .head { position: absolute; left: 50%; top: 0; width: max(380px, 28vw); transform: translateX(-50%); padding-top: 26px; }
  .free h1 { font-size: clamp(26px, 2.2vw, 32px); }
  .free .head p { margin-top: 6px; font-size: 15px; }

  ul { position: relative; display: flex; flex-wrap: wrap; align-items: center; align-content: start; gap: 26px 36px; padding-top: 42px; pointer-events: none; }
  ul .name { pointer-events: auto; }
  ul.left { grid-column: 1; justify-content: flex-end; text-align: right; }
  ul.right { grid-column: 2; }
  .free ul { grid-row: 1 / span 2; }
  .game ul { flex-flow: column; align-items: flex-end; justify-content: flex-start; gap: clamp(16px, 4.4vh, 42px); padding-top: 34px; }
  .game ul.right { align-items: flex-start; }
  .game .left li:nth-child(2), .game .left li:nth-child(3) { margin-right: 70px; }
  .game .right li:nth-child(2), .game .right li:nth-child(3) { margin-left: 70px; }
  .bob { animation: bob 5s ease-in-out infinite; }
  @keyframes bob { 0%, 100% { transform: translateY(-4px); } 50% { transform: translateY(5px); } }

  .name { display: block; padding: 2px 6px; border: 0; border-bottom: 2px solid transparent; background: rgb(14 14 13 / 0.78); line-height: 1.2; text-align: inherit; text-decoration: none; transition: color 0.2s, opacity 0.2s, transform 0.35s; }
  .big { font-size: 32px; font-weight: 650; letter-spacing: -0.025em; }
  .game .big { padding: 5px 12px 6px; border: 1px solid var(--edge); font-size: clamp(22px, 2.1vw, 33px); white-space: nowrap; }
  .game .big:hover { border-color: var(--ink); background: var(--ink); color: var(--paper); }
  .game .held, .game .held:hover { border-color: var(--money); background: var(--money); color: var(--paper); }
  .game .nope, .game .nope:hover { border-color: transparent; background: rgb(14 14 13 / 0.78); color: var(--muted); opacity: 0.6; text-decoration: line-through; }
  .mid { font-size: 21px; font-weight: 500; letter-spacing: -0.01em; }
  .low { font-size: 16px; color: #cbc6b9; }
  small { display: inline-block; margin-left: 10px; font-size: 15px; font-weight: 400; letter-spacing: 0; }
  .free .held { color: var(--ink); border-color: var(--ink); }
  .free .held.funds { border-color: var(--money); }
  /* A held name gives a little, towards the octopus. */
  .left .held { transform: translateX(7px); }
  .right .held { transform: translateX(-7px); }
  .free .focus { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .pointing .name:not(.focus, .funds, .other) { opacity: 0.32; }

  .hand { position: absolute; left: 0; top: 0; width: 0; height: 0; font-size: 14px; white-space: nowrap; text-decoration: none; animation: come 0.5s 0.35s both; }
  .hand span { position: absolute; top: 14px; padding: 1px 6px; background: var(--paper); border-bottom: 2px solid var(--ink); transform: translateX(-50%); }
  .hand.funds span { border-color: var(--money); }
  @keyframes come { from { opacity: 0; } }

  .card { position: absolute; left: 50%; width: 340px; margin-left: -170px; text-align: center; pointer-events: none; }
  .card a { pointer-events: auto; }
  .card h2 { font-size: 30px; }
  .card h2 a { text-decoration: none; }
  .line { font-size: 16px; line-height: 1.35; }
  .line + .line { margin-top: 10px; }
  .line a { display: block; font-size: 14px; color: var(--muted); }
  .sum { display: flex; justify-content: center; gap: 18px; margin-top: 8px; font-size: 14px; color: var(--muted); }
  .sum span::before { content: ''; display: inline-block; width: 16px; height: 2px; margin-right: 7px; vertical-align: 4px; background: var(--ink); }
  .sum .funds::before { background: var(--money); }

  .bar { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; gap: 24px; height: 58px; padding: 0 20px; background: var(--paper); border-top: 1px solid var(--rule); font-size: 14px; }
  .bar span { color: var(--muted); white-space: nowrap; }
  .bar button { padding: 5px 0; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); white-space: nowrap; }
  .bar button:hover, .bar [aria-current] { color: var(--ink); }
  .bar [aria-current] { border-color: var(--ink); }
  .bar .more { color: var(--ink); text-decoration: underline; text-underline-offset: 4px; }
  .bar .solid, .bar .solid:hover { padding: 8px 16px; background: var(--ink); color: var(--paper); }
  .bar select { height: 36px; padding: 0 8px; border: 1px solid var(--edge); background: var(--paper); }

  .phone { display: block; padding: 0 16px; }
  .phone .head, .phone.free .head { position: relative; left: 0; width: auto; transform: none; padding: 16px 0 14px; text-align: left; }
  .phone h1 { font-size: 28px; }
  .phone .head p { margin-top: 6px; font-size: 15px; }
  .phone ul, .phone ul.left { flex-flow: row wrap; justify-content: center; gap: 10px 14px; margin-bottom: 10px; padding: 0; text-align: center; }
  .phone.game ul li { margin: 0; }
  .phone.game .big { padding: 4px 9px 5px; font-size: 18px; }
  .phone .big { font-size: 22px; }
  .phone .mid { font-size: 17px; }
  .phone .low { font-size: 15px; }
  .phone .card { margin: 0; left: 12px; right: 12px; width: auto; transform: translateY(-100%); }
  .phone .card h2 { display: none; }
  .phone .line { display: inline-block; padding: 2px 8px; background: rgb(14 14 13 / 0.85); font-size: 14px; }
  .phone .line + .line { margin-top: 2px; }
  .phone .line a { display: inline; margin-left: 8px; }
  .phone.free .card { display: none; }
  .phone .bar { gap: 12px; padding: 0 8px; }
  .phone .bar select { width: 104px; }
  .phone .bar .solid { padding: 8px 11px; }
  @media (prefers-reduced-motion: reduce) { .hand, .bob { animation: none; } .name { transition: none; } }
</style>
