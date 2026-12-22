<script module>
  // Kept while you look at another page.
  const me = $state({ round: 0, from: null, to: null, trail: [], stage: 'start' })
</script>

<script>
  // The landing page: how is this company connected to that one? The octopus is the
  // company you are at, and its arms hold the ones it is linked to, each with proof.
  import { untrack } from 'svelte'
  import { fade, fly } from 'svelte/transition'
  import { describe, findPath, kindOf, markNames, neighbours } from './lib/atlas.js'
  import { createCreature } from './lib/creature.js'
  import { PAIRS, connected, landscape, proofs, sheets } from './lib/journey.js'
  import { SIZE, single } from './lib/octopus.js'
  import { shortName } from './lib/world.js'
  import Web from './Web.svelte'
  import Picker from './Picker.svelte'
  let { atlas, evidence } = $props()
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  // svelte-ignore state_referenced_locally
  const map = landscape(atlas), reach = connected(atlas), name = (id) => shortName(atlas.byId.get(id))
  if (!me.from) [me.from, me.to] = PAIRS[0]

  let width = $state(0), height = $state(0), hover = $state(null), sheet = $state(0), which = $state(0), choosing = $state(false), pick = $state([null, null]), stuck = $state(null), diving = $state(false)
  let page = $state(), outer = $state(0), tall = $state(0)
  // Small screens list the names beside or below the octopus, not on its arms.
  const low = $derived(tall < 520 && outer >= 560), small = $derived(outer < 900 || low)
  const cam = $derived.by(() => {
    if (small) { const k = Math.min(width / 1390, height / SIZE.h); return { k, x: width / 2 - 750 * k, y: 6 } }
    const top = me.stage === 'start' ? 34 : 12, k = Math.max(0.56, Math.min(1.3, width / SIZE.w, (height - top) / SIZE.h))
    return { k, x: (width - SIZE.w * k) / 2, y: top }
  })
  const here = $derived(me.trail.at(-1) ?? me.from), best = $derived(findPath(atlas, me.from, me.to)), jumps = $derived(me.trail.length - 1)
  const tied = $derived(new Set(neighbours(atlas, here).map((n) => n.company.id)))
  const all = $derived(width ? sheets(atlas, here, me.to, small ? 1 : 1 / cam.k) : [[]]), spots = $derived(me.stage === 'play' ? all[sheet % all.length] : [])
  const listed = $derived(me.stage === 'play' && small ? all.flat() : [])
  const active = $derived(spots.find((s) => s.id === hover) ?? null)

  // At the start, the arm tips hold up the pair and a few well-known names.
  const crowd = $derived(['openai', 'nvidia', 'anthropic', 'microsoft', 'google', 'databricks', 'amazon', 'cohere'].filter((id) => id !== me.from && id !== me.to).slice(0, 6))
  const tips = $derived.by(() => {
    if (me.stage !== 'start') return []
    const ids = small ? [me.from, ...Array(6).fill(null), me.to] : [me.from, ...crowd, me.to]
    return ids.map((id, i) => {
      const arm = i, line = single.rest[arm], index = line.reduce((b, p, k) => (p.y < line[b].y ? k : b), 0)
      return { id, arm, index, end: id === me.from || id === me.to }
    }).filter((t) => t.id)
  })

  // The proof on show: what you point at, the jump you just made, or the first name.
  const pair = $derived(hover ? [here, hover] : jumps > 0 ? me.trail.slice(-2) : me.stage === 'play' && spots[0] ? [here, all[0][0].id] : null)
  const list = $derived(pair ? proofs(atlas, evidence, ...pair) : []), shown = $derived(list.length ? list[which % list.length] : null)
  $effect(() => { void [pair?.[0], pair?.[1]]; which = 0 })
  const host = (u) => new URL(u).hostname.replace(/^www\./, '')
  const day = (s) => { const t = Date.parse(s); return Number.isNaN(t) ? s : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) }
  const paper = (c) => (c.publisher || host(c.url)).replace(/^www\./, '')
  const parts = (p) => markNames(p.item.quote, [atlas.byId.get(p.link.from), atlas.byId.get(p.link.to)])

  let mouse = null, dive = null, startle = -1e9, born = 0, lines = [], creature = null
  const tags = {}, held = {}
  function show(stage) { me.stage = stage; hover = null; sheet = 0; mouse = null; born = performance.now(); page?.scrollTo(0, 0) }
  function begin(from = me.from, to = me.to) { me.from = from; me.to = to; me.trail = [from]; choosing = false; show('play') }
  // Returning to a company already on the route rewinds to it.
  function land(id) { const seen = me.trail.indexOf(id); me.trail = seen < 0 ? [...me.trail, id] : me.trail.slice(0, seen + 1); diving = false; dive = null; show(id === me.to ? 'done' : 'play') }
  // Swim down the arm that holds the company, then unfurl as that company.
  function jump(id) {
    if (!tied.has(id) || dive) return
    const s = spots.find((q) => q.id === id)
    if (still || small || !s) return land(id)
    diving = true; dive = { at: performance.now(), arm: s.arm, index: s.index, id }
  }
  function back() { me.trail = me.trail.slice(0, -1); show('play') }
  function solve() { me.trail = [me.from, ...best.map((s) => s.to)]; show('done') }
  function another() {
    me.round++
    if (me.round < PAIRS.length) [me.from, me.to] = PAIRS[me.round]
    else {
      // After the chosen pairs, any two well-linked companies two to four jumps apart.
      const pool = [...reach].filter((id) => atlas.byId.get(id).degree > 4), any = () => pool[Math.floor(Math.random() * pool.length)]
      do { me.from = any(); me.to = any() } while (me.from === me.to || ![2, 3, 4].includes(findPath(atlas, me.from, me.to)?.length))
    }
    me.trail = []; show('start')
  }
  function choose(i, id) {
    pick[i] = id; stuck = pick.find((p) => p && !reach.has(p)) ?? null
    if (pick[0] && pick[1] && pick[0] !== pick[1] && !stuck) { begin(...pick); pick = [null, null] }
  }

  const local = (e) => { const b = e.currentTarget.getBoundingClientRect(); return { x: (e.clientX - b.left - cam.x) / cam.k, y: (e.clientY - b.top - cam.y) / cam.k } }
  function nearest(p) {
    const found = creature?.armAt(p.x, p.y)
    return found ? (spots.filter((s) => s.arm === found.arm).sort((a, b) => Math.abs(a.index - found.index) - Math.abs(b.index - found.index))[0] ?? null) : null
  }
  function move(e) {
    if (e.pointerType !== 'mouse') return
    mouse = local(e)
    if (me.stage === 'play' && !small && !e.target.closest('.tag, .panel')) hover = nearest(mouse)?.id ?? null
  }
  function click(e) {
    if (e.target.closest('a, button, input, .panel')) return
    const p = local(e), s = me.stage === 'play' && !small ? nearest(p) : null
    if (s) return jump(s.id)
    // Poke the body and it flinches.
    if (Math.abs(p.x - 745) < 170 && p.y > 560 && p.y < 990) startle = performance.now()
  }

  // Behind the octopus: every company as a faint light, drawn once for each size.
  const BLUE = '142 172 255', CREAM = '244 240 230'
  function field(canvas) {
    $effect(() => {
      const ratio = Math.min(2, devicePixelRatio || 1), g = canvas.getContext('2d'), at = (id) => { const p = map.get(id); return [p.x * width, 20 + p.y * (height - 40)] }
      canvas.width = width * ratio; canvas.height = height * ratio; g.scale(ratio, ratio)
      for (const id of map.keys()) { const c = atlas.byId.get(id), [x, y] = at(id); g.fillStyle = `rgb(${c.group === 'Investors' ? BLUE : CREAM} / 0.3)`; g.beginPath(); g.arc(x, y, 0.7 + Math.sqrt(c.degree) * 0.25, 0, 6.2832); g.fill() }
    })
  }
  const glow = document.createElement('canvas')
  { glow.width = glow.height = 64; const g = glow.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.18, `rgb(${BLUE} / 0.95)`); r.addColorStop(0.5, `rgb(${BLUE} / 0.3)`); r.addColorStop(1, `rgb(${BLUE} / 0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64) }

  let over = $state()
  function draw(canvas) {
    const it = creature = createCreature(canvas, single, still)
    if (!it) return
    let frame = 0
    if (!born) born = performance.now()
    function paint(now) {
      frame = requestAnimationFrame(paint)
      untrack(() => {
        const a = active, c = cam, w = width, h = height
        const tones = a ? single.arms.map((_, i) => (i === a.arm ? 1 : 0.24)) : null
        lines = it.move(now, { mouse, held: a?.arm, tones, born, startle })
        let view = c
        if (dive) { const p = lines[dive.arm][dive.index], t = Math.min(1, (now - dive.at) / 700), k = c.k * (1 + 4.5 * t * t * t), hold = t * t * (3 - 2 * t); view = { k, x: (c.x + p.x * c.k) * (1 - hold) + (w / 2) * hold - p.x * k, y: (c.y + p.y * c.k) * (1 - hold) + (h / 2) * hold - p.y * k } }
        it.draw(now, w, h, view, a ? lines[a.arm][a.index] : mouse)
        const shown = (p) => Math.min(1, Math.max(0, (p.r / p.full) * 1.6 - 0.6)).toFixed(2)
        // Names ride on the arms.
        if (!small) for (const s of spots) { const el = tags[s.id], p = lines[s.arm][s.index], q = single.rest[s.arm][s.index]; if (el) { el.style.transform = `translate(${(s.x + p.x - q.x) * c.k}px,${(s.y + p.y - q.y) * c.k}px)`; el.style.opacity = shown(p) } }
        for (const t of tips) { const p = lines[t.arm][t.index], el = held[t.id]; if (!el) continue; const half = el.offsetWidth / 2 + 4, x = Math.max(half, Math.min(w - half, c.x + p.x * c.k)), y = Math.max(14, c.y + (p.y - p.r) * c.k - (small ? 13 : 20)); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; el.style.opacity = shown(p) }
        light(now, view, spots, a)
        if (dive && now - dive.at > 700) land(dive.id)
      })
    }
    // Light runs along the arms, the way the money went.
    function light(now, view, spots, a) {
      if (!over) return
      const g = over.getContext('2d'), ratio = Math.min(2, devicePixelRatio || 1), W = Math.round(width * ratio), H = Math.round(height * ratio), time = still ? 0.35 : now / 1000
      if (over.width !== W || over.height !== H) { over.width = W; over.height = H }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(ratio, 0, 0, ratio, 0, 0); g.globalCompositeOperation = 'lighter'
      const spark = (x, y, r, al) => { g.globalAlpha = al; g.drawImage(glow, x - r, y - r, r * 2, r * 2) }
      spots.forEach((s, n) => {
        if (!s.paid || (a && a !== s)) return
        const line = lines[s.arm], many = a ? 4 : 1
        for (let k = 0; k < many; k++) {
          const t = (time * (a ? 0.42 : 0.2) + n * 0.37 + k / many) % 1, p = line[Math.floor((s.paid === 'out' ? t : 1 - t) * s.index)]
          if (p && p.r > 1) spark(view.x + p.x * view.k, view.y + p.y * view.k, (a ? 26 : 17) * view.k, Math.sin(t * Math.PI))
        }
      })
    }
    frame = requestAnimationFrame(paint)
    return () => { cancelAnimationFrame(frame); it.end() }
  }
</script>

{#snippet proof(p)}
  {#if p.item.quote}<blockquote>“{#each parts(p) as q}{#if q.name}<mark>{q.text}</mark>{:else}{q.text}{/if}{/each}”</blockquote>
  {:else if p.item.cited[0]?.title}<p class="kind">No quoted sentence. The article is headed:</p><blockquote>{p.item.cited[0].title}</blockquote>
  {:else}<p class="kind">No quoted sentence. The source is linked below.</p>{/if}
  <p class="source">
    {#if p.item.cited[0]}{@const c = p.item.cited[0]}<a href={c.url} title={c.title} target="_blank" rel="noreferrer">{paper(c)}</a>{#if c.date}<span>{day(c.date)}</span>{/if}{/if}
    {#if p.item.pageUrl}<a class="via" href={p.item.pageUrl} target="_blank" rel="noreferrer">{p.item.quote ? 'Quoted from' : 'See'} Wikipedia: {p.item.page}</a>{/if}
  </p>
{/snippet}

<svelte:window bind:innerWidth={outer} bind:innerHeight={tall} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<main bind:this={page} class={['journey', me.stage, small && 'compact', low && 'low', diving && 'diving', active && 'dim']}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="sea" bind:clientWidth={width} bind:clientHeight={height} onpointermove={move} onpointerleave={() => { mouse = null; hover = null }} onclick={click}>
    {#if me.stage === 'done'}<Web {atlas} {map} trail={me.trail} compact={small} />
    {:else if width}
      <canvas class="field" {@attach field} aria-hidden="true"></canvas>
      <canvas {@attach draw} aria-hidden="true"></canvas>
      <canvas bind:this={over} aria-hidden="true"></canvas>
    {/if}
    {#if me.stage !== 'done'}<p class={['body', me.stage]} style="left:{cam.x + 745 * cam.k}px;top:{cam.y + (me.stage === 'start' ? 800 : 755) * cam.k}px;font-size:{me.stage === 'start' ? 230 * cam.k : Math.max(small ? 17 : 30, Math.min(92, 620 / name(here).length + 14) * cam.k)}px">{#if me.stage === 'start'}?{:else}<a href="#/company/{here}">{name(here)}</a>{/if}</p>{/if}
    {#each tips as t (me.stage + t.id + t.arm)}<span bind:this={held[t.id]} class={['tip', t.end && 'pole']}>{name(t.id)}</span>{/each}
    {#if me.stage === 'play' && !small}
      <div class="tags" style="left:{cam.x}px;top:{cam.y}px">
        {#each spots as s (here + s.id)}
          <button bind:this={tags[s.id]} class={['tag', s.right ? 'right' : 'left', hover === s.id && 'on', s.id === me.to && 'goal', s.paid && 'paid', me.trail.includes(s.id) && 'been']} style="width:{s.w * cam.k}px;height:{s.h * cam.k}px" onclick={() => jump(s.id)} onpointerenter={() => (hover = s.id)} onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) hover = s.id }} onblur={() => (hover = null)}><i></i><span><b>{name(s.id)}</b><small>{s.small}</small></span></button>
        {/each}
      </div>
    {/if}
  </div>

  {#if me.stage === 'start'}
    <section class="panel task">
      <h1>How is <b>{name(me.from)}</b> connected to <b>{name(me.to)}</b>?</h1>
      <div class="go"><button class="solid" onclick={() => begin()}>Start from {name(me.from)}</button><button onclick={another}>Another pair</button><button onclick={() => (choosing = !choosing)} aria-expanded={choosing}>Pick your own</button></div>
      {#if choosing}<div class="own" in:fade={{ duration: 150 }}><Picker {atlas} label="From" placeholder="From" value={pick[0]} onpick={(id) => choose(0, id)} /><Picker {atlas} label="To" placeholder="To" value={pick[1]} onpick={(id) => choose(1, id)} />{#if stuck}<p>No recorded link leads to {name(stuck)} from the others yet.</p>{/if}</div>{/if}
    </section>
    <section class="panel how"><p>The octopus is the company you are at. Its arms hold the companies it is linked to.</p><p>Follow an arm to jump. Every jump shows its proof: the sentence, the article and the date.</p><p class="quiet">{reach.size} companies and investors, {atlas.links.length} sourced links</p></section>
  {:else if me.stage === 'play'}
    <section class="panel task">
      <h1>Get to <b>{name(me.to)}</b></h1>
      <ol class="trail">{#each me.trail as id, i (i)}<li class={[i === jumps && 'now']}>{name(id)}</li>{/each}</ol>
      <div class="go">{#if all.length > 1 && !small}<button class="more" onclick={() => { hover = null; sheet = (sheet + 1) % all.length; born = performance.now() }}>More names ({(sheet % all.length) + 1} of {all.length})</button>{/if}{#if jumps}<button onclick={back}>Go back</button>{/if}<button onclick={solve}>Show the way</button></div>
      {#if !small}<p class="quiet">{jumps ? '' : 'Point at an arm to see the proof. Click to jump. '}Blue light runs the way the money went. An investment is a stake, not control.</p>{/if}
    </section>
    {#if small}<ul class="names">{#each listed as s (here + s.id)}<li><button class={[hover === s.id && 'on', s.id === me.to && 'goal', s.paid && 'paid', me.trail.includes(s.id) && 'been']} onclick={() => { if (hover === s.id) jump(s.id); else hover = s.id }}><i></i><span><b>{name(s.id)}</b><small>{s.small}</small></span></button></li>{/each}</ul>{/if}
    {#if shown}<section class="panel proof" aria-live="polite">
      <h2>{describe(atlas, shown.link)}</h2>
      {@render proof(shown)}
      {#if small && shown.link.type === 'investment'}<p class="stake">An investment is a stake, not control.</p>{/if}
      <div class="go">{#if small && hover}<button class="solid" onclick={() => jump(hover)}>Jump to {name(hover)}</button>{/if}{#if list.length > 1}<button onclick={() => which++}>Source {(which % list.length) + 1} of {list.length}</button>{/if}</div>
    </section>{/if}
  {:else}
    <section class="finish">
      <header><h1><b>{name(me.from)}</b> to <b>{name(me.to)}</b> in {jumps} {jumps === 1 ? 'jump' : 'jumps'}</h1><p>{jumps <= best.length ? 'No shorter way is on record.' : `The shortest way takes ${best.length}.`} Your route is one arm in a web with no single centre.</p>
        <div class="go">{#if jumps > best.length}<button onclick={solve}>Show it</button>{/if}<button onclick={() => begin()}>Play it again</button><button class="solid" onclick={another}>Next pair</button></div></header>
      <ol class="route" style="--n:{jumps}">
        {#each me.trail.slice(1) as id, i (i)}{@const p = proofs(atlas, evidence, me.trail[i], id)[0]}
          <li in:fly={{ y: still ? 0 : 24, duration: still ? 0 : 500, delay: still ? 0 : 500 + i * 240 }}><h2>{describe(atlas, p.link)}</h2>{@render proof(p)}</li>
        {/each}
      </ol>
    </section>
  {/if}
</main>

<style>
  :global(body:has(.journey)) { height: 100dvh; overflow: hidden; }
  :global(body:has(.journey) #app) { display: flex; flex-direction: column; height: 100%; }
  :global(body:has(.journey) header) { flex: none; }
  .journey { position: relative; flex: 1; min-height: 0; overflow: hidden; }
  .sea { position: absolute; inset: 0; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  h1 b { font-weight: inherit; color: var(--money); }
  .solid { border: 0; white-space: nowrap; }
  .go { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; }
  .go button:not(.solid) { padding: 4px 0; border: 0; background: none; font-size: 15px; color: var(--ink); text-decoration: underline; text-decoration-color: var(--edge); text-underline-offset: 4px; white-space: nowrap; }
  .go button:not(.solid):hover { text-decoration-color: currentColor; }

  .body { position: absolute; transform: translate(-50%, -50%); font-weight: 700; line-height: 1; letter-spacing: -0.03em; white-space: nowrap; transition: opacity 0.2s; }
  .body.start { padding: 0 0.12em; -webkit-text-stroke: 0.09em var(--paper); paint-order: stroke fill; pointer-events: none; }
  .body a { display: block; padding: 0.12em 0.35em 0.2em; background: var(--paper); text-decoration: none; }
  .tip { position: absolute; left: 0; top: 0; padding: 1px 8px 2px; background: rgb(14 14 13 / 0.72); font-size: 15px; font-weight: 600; white-space: nowrap; pointer-events: none; }
  .tip.pole { background: var(--money); color: var(--paper); font-size: 20px; font-weight: 650; letter-spacing: -0.015em; }

  .tags { position: absolute; transition: opacity 0.2s; }
  .tag { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 6px; padding: 0; border: 0; background: none; text-align: left; opacity: 0; }
  .tag.left { flex-direction: row-reverse; text-align: right; }
  .tag span { padding: 2px 5px; line-height: 1.15; white-space: nowrap; text-shadow: 0 0 3px var(--paper), 0 0 3px var(--paper), 0 0 5px var(--paper), 0 0 7px var(--paper), 0 0 9px var(--paper); }
  .tag b { display: block; font-size: 15px; font-weight: 600; }
  .tag small { display: block; font-size: 12.5px; color: var(--muted); }
  i { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--ink); }
  .paid i { background: var(--money); }
  .been b { color: var(--muted); }
  .dim .tag:not(.on) span, .dim .tag:not(.on) i { opacity: 0.4; }
  .goal span { background: var(--money); color: var(--paper); text-shadow: none; }
  .goal small, .on small { color: inherit; }
  .on span { background: var(--ink); color: var(--paper); text-shadow: none; }

  .panel { position: absolute; bottom: 34px; width: min(410px, 28vw); transition: opacity 0.2s; }
  .task { left: 32px; }
  .task h1 { font-size: clamp(30px, 3.2vw, 52px); line-height: 1.02; letter-spacing: -0.04em; }
  .task .go { margin-top: 20px; }
  .task .solid { padding: 11px 18px; font-size: 16px; }
  .task .quiet { max-width: 36ch; margin-top: 12px; }
  .stake { margin-top: 5px; font-size: 13px; color: var(--muted); }
  .own { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
  .own :global(.picker) { flex: 1; min-width: 130px; }
  .own :global(.picker ul) { top: auto; bottom: calc(100% + 6px); }
  .own p { width: 100%; font-size: 14px; color: var(--muted); }
  .how { right: 32px; width: min(330px, 24vw); }
  .how p + p { margin-top: 10px; }
  .trail { display: flex; flex-wrap: wrap; margin-top: 12px; font-size: 15px; color: var(--muted); }
  .trail li + li::before { content: ''; display: inline-block; width: 16px; height: 1px; margin: 0 8px; vertical-align: 4px; background: var(--edge); }
  .trail .now { color: var(--ink); font-weight: 600; }
  .proof { right: 32px; min-height: 214px; }
  .proof h2 { margin-bottom: 8px; font-size: 21px; }
  .proof .go { margin-top: 8px; }
  blockquote { font-size: 17px; line-height: 1.42; text-wrap: pretty; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 6; line-clamp: 6; overflow: hidden; }
  mark { padding: 0; background: none; color: var(--money); }
  .kind { margin-bottom: 4px; font-size: 14px; color: var(--muted); }
  .source { display: flex; flex-wrap: wrap; gap: 2px 14px; margin-top: 9px; font-size: 14px; color: var(--muted); }
  .source a:first-child { color: var(--ink); }
  .diving :is(.tags, .panel, .body) { opacity: 0; }

  .done .sea { bottom: auto; height: calc(100% - 330px); min-height: 45%; }
  .finish { position: absolute; inset: auto 0 0; height: 330px; max-height: 55%; overflow: auto; padding: 14px 32px 16px; }
  .finish header { position: static; display: flex; align-items: center; gap: 24px; height: auto; margin-bottom: 26px; padding: 0; border: 0; background: none; }
  .finish h1 { font-size: clamp(28px, 2.7vw, 42px); letter-spacing: -0.035em; }
  .finish header p { color: var(--muted); }
  .finish header .go { flex: none; margin-left: auto; }
  .route { display: grid; grid-template-columns: repeat(var(--n), minmax(250px, 1fr)); }
  .route li { position: relative; padding: 22px 32px 0 0; border-top: 2px solid var(--money); }
  .route li::before { content: ''; position: absolute; left: 0; top: -8px; width: 14px; height: 14px; border-radius: 50%; background: var(--money); }
  .route h2 { margin-bottom: 9px; font-size: 22px; line-height: 1.18; }

  @media (max-width: 1250px) { .proof { right: 20px; bottom: 20px; padding: 12px; background: rgb(14 14 13 / 0.86); } }

  /* Small screens: the octopus on top, then the names, with the proof kept in view. */
  .compact { overflow: auto; }
  .compact .sea { position: relative; inset: auto; height: min(72vw, 38dvh); }
  .compact.play .sea { height: min(56vw, 27dvh); }
  .compact .panel { position: static; width: auto; min-height: 0; padding: 12px 16px; }
  .compact .task h1 { font-size: 34px; }
  .compact.play .task { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 2px 14px; padding: 4px 16px 8px; }
  .compact.play .trail { grid-column: 1 / -1; order: 3; margin: 0; }
  .compact.play .task h1 { font-size: 21px; }
  .compact .trail { margin-top: 5px; font-size: 14px; }
  .compact .task .go { margin-top: 12px; }
  .compact.play .task .go { flex-wrap: nowrap; gap: 14px; margin: 0; }
  .compact .tip { padding: 0 6px 1px; font-size: 13px; }
  .compact .tip.pole { font-size: 14px; }
  .compact .names { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; padding: 4px 16px 12px; }
  .names button { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 46px; padding: 0; border: 0; border-top: 1px solid var(--rule); background: none; text-align: left; line-height: 1.2; }
  .names span { min-width: 0; padding: 2px 5px; }
  .names b, .names small { display: block; overflow: hidden; font-size: 15px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .names small { font-size: 12.5px; font-weight: 400; color: var(--muted); }
  .names .goal small, .names .on small { color: inherit; }
  .compact .proof { position: sticky; bottom: 0; padding: 12px 16px 14px; background: var(--paper); border-top: 1px solid var(--edge); }
  .compact .proof h2 { margin-bottom: 4px; font-size: 17px; }
  .compact blockquote { font-size: 15px; line-height: 1.35; -webkit-line-clamp: 3; line-clamp: 3; }
  .compact .source { margin-top: 5px; font-size: 12.5px; }
  .compact .proof .go { margin-top: 6px; }
  .compact .proof .solid { padding: 6px 12px; }
  .compact.done .sea { min-height: 0; height: min(76vw, 40dvh); }
  .compact .finish { position: static; height: auto; max-height: none; padding: 8px 16px 24px; overflow: visible; background: none; }
  .compact .finish header { flex-wrap: wrap; gap: 6px 16px; margin-bottom: 18px; }
  .compact .finish header .go { margin: 6px 0 0; }
  .compact .route { display: block; }
  .compact .route li { padding: 16px 0 24px; }
  /* A phone held sideways: the octopus on the left, everything else on the right. */
  .low { overflow: hidden; }
  .low .sea, .low.done .sea { position: absolute; inset: 0 54% 0 0; height: auto; }
  .low > :global(:not(.sea)) { margin-left: 46%; }
  .low.play { display: flex; flex-direction: column; }
  .low.play .names { flex: 1; min-height: 0; overflow: auto; }
  .low.play .panel { flex: none; padding: 6px 16px; }
  .low.play .task { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .low.play .task h1 { font-size: 18px; }
  .low.play .trail { display: none; }
  .low .task h1 { font-size: 27px; }
  .low blockquote { font-size: 14px; -webkit-line-clamp: 2; line-clamp: 2; }
  .low .finish { height: 100%; overflow: auto; }

  @media (max-height: 520px) and (min-width: 560px) {
    :global(body:has(.journey) #app > header) { flex-wrap: nowrap; height: 42px; padding: 0 16px; gap: 14px; }
    :global(body:has(.journey) #app > header .picker) { order: 0; width: 150px; margin-left: auto; }
    :global(body:has(.journey) #app > header .picker input) { height: 30px; font-size: 14px; }
    :global(body:has(.journey) #app > header nav) { margin: 0; gap: 12px; }
    :global(body:has(.journey) #app > header nav a) { padding: 4px 0; font-size: 13px; }
  }
</style>
