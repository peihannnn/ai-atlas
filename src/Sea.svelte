<script module>
  // The answer given to the question, kept while a visitor looks at the proof on another page.
  let answered = null
</script>

<script>
  // The quiz and the categories: a wall of sea creatures, one tile for each connected company.
  // The quiz (#/sea/most): guess first, then the tiles grow to show the answer.
  // A category (#/sea/who-investors): its companies gather in the middle, and the strip says what each creature stands for.
  // Choosing a company opens it on the map.
  import { untrack } from 'svelte'
  import { money, neighbours } from './lib/atlas.js'
  import { KINDS, creatures, whoId } from './lib/creatures.js'
  import { topBackers } from './lib/journey.js'
  import { shortName } from './lib/world.js'
  let { atlas, id } = $props()
  const CW = 212, CH = 236, TW = 190, TH = 212
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  // The wall: even columns, every second one half a step lower, joined at its edges so it never ends.
  const list = untrack(() => atlas.companies.filter((c) => c.degree).sort((a, b) => b.degree - a.degree))
  const cols = 2 * Math.ceil(Math.sqrt(list.length) / 2), rowsN = Math.ceil(list.length / cols), WW = cols * CW, WH = rowsN * CH
  const wrap = (d, size) => ((((d + size / 2) % size) + size) % size) - size / 2
  // The best connected start in view, around the card rather than behind it.
  const cells = Array.from({ length: cols * rowsN }, (_, i) => ({ x: wrap((i % cols) * CW, WW), y: wrap(Math.floor(i / cols) * CH + (i % 2 ? CH / 2 : 0), WH) }))
  const reach = (c) => Math.hypot(c.x, c.y * 1.5) + (Math.abs(c.x) < 230 && Math.abs(c.y) < 190 ? 2000 : 0)
  cells.sort((a, b) => reach(a) - reach(b))
  // No two of a kind side by side, as far as the numbers allow.
  const looks = untrack(() => creatures(atlas)), seated = []
  { const waiting = [...list]
    for (const cell of cells.slice(0, list.length)) {
      const beside = seated.filter((s) => { const dx = Math.abs(wrap(s.cell.x - cell.x, WW)), dy = Math.abs(wrap(s.cell.y - cell.y, WH)); return dx <= CW && dy <= CH && dx + dy < CW + CH })
      const cost = (c, i) => i + 1000 * beside.filter((s) => s.c.group === c.group).length
      let best = 0
      for (let i = 1; i < waiting.length; i++) if (cost(waiting[i], i) < cost(waiting[best], best)) best = i
      seated.push({ c: waiting.splice(best, 1)[0], cell })
    } }
  const tiles = seated.map(({ c, cell }) => ({ c, cell, home: cell, x: cell.x, y: cell.y, el: null, shown: null, sx: 0, sy: 0, lift: 0, size: 0, turn: 0, place: null }))
  const tileOf = new Map(tiles.map((t) => [t.c.id, t]))

  let width = $state(0), height = $state(0), wall = $state()
  // A phone on its side is too low for the usual layout: smaller tiles, a slimmer panel. The same numbers are in the styles.
  let high = $state(innerHeight), wide = $state(innerWidth)
  const short = $derived(high < 500 && wide > high), small = $derived(!short && width < 900)
  const PANEL = $derived(short ? 324 : 416)
  // Phones see the same wall from further away.
  const zoom = $derived(short ? 0.5 : small ? 0.64 : 1), tw = $derived(TW * zoom), th = $derived(TH * zoom)
  // One family at a time: its companies gather and the rest fade.
  const FAMILIES = Object.entries(KINDS).map(([group, k]) => ({ ...k, group, id: whoId(group), count: list.filter((c) => c.group === group).length }))
  const kind = $derived(FAMILIES.find((k) => k.id === id) ?? null)
  // The question. Before the guess every tile is the same size, in alphabetical order. After it, area shows the number.
  const asking = $derived(id === 'most')
  let guess = $state(answered), look = $state(null)
  // The candidates are settled when the question opens. Turning or resizing the screen only moves them.
  const best = $derived((void asking, topBackers(atlas, untrack(() => short || wide < 900) ? 6 : 8))), ranked = $derived(new Map(best.map((b) => [b.c.id, b])))
  const reading = $derived(best.find((b) => b.c.id === look) ?? best[0])
  $effect(() => {
    answered = guess
    look = null
  })
  $effect(() => {
    if (!asking || !width) { for (const t of tiles) t.place = null; return }
    const order = guess ? best : best.toSorted((a, b) => a.c.name.localeCompare(b.c.name)), per = Math.ceil(order.length / (small && order.length > 6 ? 3 : 2)), rows = Array.from({ length: Math.ceil(order.length / per) }, (_, i) => order.slice(i * per, (i + 1) * per))
    const share = (b) => (guess ? Math.sqrt(b.n / best[0].n) : 0.8), sum = (row) => row.reduce((s, b) => s + share(b), 0), tall = rows.map((row) => Math.max(...row.map(share)))
    const area = small ? { l: 12, t: 14, w: width - 24, h: height * 0.52 - 28 } : { l: PANEL + 4, t: short ? 12 : 24, w: width - PANEL - (short ? 16 : 32), h: height - (short ? 24 : 52) }, gap = small || short ? 10 : 24
    const heights = tall.reduce((s, x) => s + x, 0), gaps = gap * (rows.length - 1)
    const unit = Math.min(1.5, (area.h - gaps) / (heights * TH), ...rows.map((row) => (area.w - gap * (row.length - 1)) / (sum(row) * TW)))
    let top = area.t + (area.h - gaps - heights * TH * unit) / 2
    for (const t of tiles) t.place = null
    rows.forEach((row, r) => {
      let left = area.l + (area.w - sum(row) * TW * unit - gap * (row.length - 1)) / 2
      for (const b of row) { const k = share(b) * unit; tileOf.get(b.c.id).place = { x: left + (TW * k) / 2, y: top + tall[r] * TH * unit - (TH * k) / 2, k }; left += TW * k + gap }
      top += tall[r] * TH * unit + gap
    })
    speed.x = speed.y = 0; fly = null
  })
  // Where the camera looks, how fast it glides, and where it is flying to.
  const cam = { x: 0, y: 0 }, speed = { x: 0, y: 0 }
  let fly = null, drag = null, dragged = false, mouse = null
  // The middle of the space the card leaves free.
  const focus = () => (small ? { x: width / 2, y: height * 0.27 } : { x: (PANEL - 4 + width) / 2, y: height / 2 })
  // Whoever is coming swaps places with whoever was sitting there.
  function seat(free, coming) {
    const homeless = coming.filter((t) => !free.includes(t.cell)), seats = free.filter((cell) => !coming.some((t) => t.cell === cell))
    for (const t of homeless) { const to = seats.shift(), was = tiles.find((o) => o.cell === to); if (was) was.cell = t.cell; t.cell = to }
  }
  // Cells in view, clear of the card, nearest first, once the camera has put point (x, y) of the wall in focus.
  function inView(x, y) {
    const f = focus(), left = small ? 0 : PANEL, bottom = small ? height * 0.54 : height
    return cells.map((cell) => ({ cell, dx: wrap(cell.x - x, WW) * zoom, dy: wrap(cell.y - y, WH) * zoom }))
      .filter(({ dx, dy }) => f.x + dx - tw / 2 > left - 12 && f.x + dx + tw / 2 < width + 12 && f.y + dy - th / 2 > -30 && f.y + dy + th / 2 < bottom + 30)
      .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy)).map((n) => n.cell)
  }
  $effect(() => {
    if (!width || !kind) return
    const group = kind.group
    void small; void short
    untrack(() => {
      const f = focus(), mid = { x: cam.x + (f.x - width / 2) / zoom, y: cam.y + (f.y - height / 2) / zoom }, near = inView(mid.x, mid.y)
      fly = null; speed.x = speed.y = 0
      const coming = list.filter((c) => c.group === group).slice(0, near.length).map((c) => tileOf.get(c.id))
      seat(near.slice(0, coming.length), coming)
    })
  })

  // Rest the mouse on a tile and it turns over. Moving across tiles does not. On a touch screen, tap.
  let turned = $state(null), resting = 0
  function rest(t) {
    if (turned === t.c.id || (asking && !(guess && ranked.has(t.c.id)))) return
    clearTimeout(resting); resting = setTimeout(() => { if (!drag) turned = t.c.id }, 280)
  }
  function unrest() { clearTimeout(resting); turned = null }
  $effect(() => { void id; return unrest })
  const month = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
  // What the back says: a curve if there are figures, and otherwise who the money ties it to.
  function back(c) {
    const s = atlas.series[c.id], round = atlas.rounds[c.id], [title, points] = s?.revenue?.length > 1 ? ['Annualized revenue', s.revenue] : s?.valuation?.length > 1 ? ['Valuation', s.valuation] : []
    const worth = s?.valuation?.at(-1), links = atlas.linksOf.get(c.id).filter((l) => l.type === 'investment')
    const into = links.filter((l) => l.to === c.id).map((l) => l.from), out = links.filter((l) => l.from === c.id).map((l) => l.to)
    const [says, ids] = c.group !== 'Investors' && into.length ? ['Funded by', into] : out.length ? ['Backs', out] : into.length ? ['Funded by', into] : ['Tied to', neighbours(atlas, c.id).map((n) => n.company.id)]
    const them = [...new Set(ids)].map((i) => atlas.byId.get(i)).sort((a, b) => b.degree - a.degree), names = them.map(shortName)
    // Without a curve, a few bars say what kind of companies they are.
    const mix = points || them.length < 4 ? [] : Object.entries(Object.groupBy(them, (x) => x.group)).map(([g, l]) => ({ kind: KINDS[g].many, n: l.length })).sort((a, b) => b.n - a.n).slice(0, 3), few = points ? 2 : mix.length ? 3 : 6
    let curve = null
    if (points) {
      const at = points.map((p) => Date.parse(p.date)), top = Math.max(...points.map((p) => p.value)), a = at[0], z = at.at(-1)
      curve = points.map((p, i) => `${(3 + ((at[i] - a) / (z - a || 1)) * 158).toFixed(1)},${(38 - (p.value / top) * 34).toFixed(1)}`)
    }
    return { title, points, curve, mix, worth: worth && title !== 'Valuation' ? `Valued at ${money(worth.value)}, ${month(worth.date)}` : round && round.valuation !== 'Undisclosed' ? `Valued at ${round.valuation}, ${month(round.date)}` : null,
      says, count: names.length, names: names.slice(0, few), more: names.length - few, about: points ? null : c.description && c.description[0].toUpperCase() + c.description.slice(1), place: points ? null : [!c.description?.includes(c.city ?? c.country) && (c.city ?? c.country), c.founded && !c.description?.includes(c.founded) && `since ${c.founded}`].filter(Boolean).join(', ') }
  }

  const go = (to) => { location.hash = `#/sea/${to}` }
  function press(t, e) {
    if (dragged) return
    if (e.pointerType === 'touch' && !asking && turned !== t.c.id) { turned = t.c.id; return }
    if (asking) {
      if (!ranked.has(t.c.id)) return
      if (!guess) guess = t.c.id
      else if (reading.c.id !== t.c.id) look = t.c.id
      else go(t.c.id)
      return
    }
    go(t.c.id)
  }
  function down(e) { if (e.button || asking || e.target.closest('section')) return; dragged = false; if (e.target.closest('.beast') !== tileOf.get(turned)?.el) unrest(); drag = { x: e.clientX, y: e.clientY, at: performance.now(), far: 0 }; speed.x = speed.y = 0 }
  function move(e) {
    const b = wall?.getBoundingClientRect()
    mouse = b && e.pointerType === 'mouse' && !e.target.closest?.('section') ? { x: e.clientX - b.left, y: e.clientY - b.top } : null
    if (!drag) return
    const dx = (e.clientX - drag.x) / zoom, dy = (e.clientY - drag.y) / zoom, now = performance.now(), dt = Math.max(8, now - drag.at) / 1000
    drag.far += Math.hypot(dx, dy)
    if (drag.far < 6) return
    dragged = true; fly = null; unrest()
    cam.x -= dx; cam.y -= dy
    speed.x += (-dx / dt - speed.x) * 0.35; speed.y += (-dy / dt - speed.y) * 0.35
    drag = { ...drag, x: e.clientX, y: e.clientY, at: now }
  }
  function up() { if (drag && performance.now() - drag.at > 90) speed.x = speed.y = 0; drag = null; setTimeout(() => (dragged = false)) }
  function wheel(e) { if (asking || e.target.closest('section') || e.ctrlKey) return; e.preventDefault(); fly = null; unrest(); cam.x += e.deltaX; cam.y += e.deltaY }
  function key(e) {
    if (e.target.closest?.('input')) return
    if (e.key === 'Escape' && !document.querySelector('dialog[open], :popover-open')) location.hash = '#/sea'
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (step && !asking) { e.preventDefault(); const from = fly ?? cam; fly = { x: from.x + step[0] * CW, y: from.y + step[1] * CH } }
  }

  $effect(() => {
    let frame = requestAnimationFrame(paint), before = performance.now()
    function paint(now) {
      frame = requestAnimationFrame(paint)
      const dt = Math.min(0.05, (now - before) / 1000); before = now
      if (!width) return
      if (fly) {
        const k = still ? 1 : 1 - Math.exp(-dt * 5.5), dx = wrap(fly.x - cam.x, WW), dy = wrap(fly.y - cam.y, WH)
        cam.x += dx * k; cam.y += dy * k
        if (Math.hypot(dx, dy) < 0.3) fly = null
      } else if (!drag) {
        cam.x += speed.x * dt; cam.y += speed.y * dt; speed.x *= Math.exp(-dt * 3.2); speed.y *= Math.exp(-dt * 3.2)
      }
      const settle = still ? 1 : 1 - Math.exp(-dt * 6)
      for (const t of tiles) {
        const toX = t.place ? cam.x + (t.place.x - width / 2) / zoom : t.cell.x, toY = t.place ? cam.y + (t.place.y - height / 2) / zoom : t.cell.y
        t.x += wrap(toX - t.x, WW) * settle; t.y += wrap(toY - t.y, WH) * settle
        t.size = t.size ? t.size + ((t.place?.k ?? zoom) - t.size) * settle : t.place?.k ?? zoom
        t.sx = wrap(t.x - cam.x, WW) * zoom + width / 2; t.sy = wrap(t.y - cam.y, WH) * zoom + height / 2
        const seen = t.sx > -TW && t.sx < width + TW && t.sy > -TH && t.sy < height + TH
        if (seen !== t.shown) { t.shown = seen; if (t.el) t.el.style.display = seen ? '' : 'none' }
        if (!seen || !t.el) continue
        // Tiles rise and tip towards the pointer.
        const dx = mouse && !drag ? mouse.x - t.sx : 1e4, dy = mouse && !drag ? mouse.y - t.sy : 1e4, near = Math.exp(-(dx * dx + dy * dy) / 26000)
        t.lift += (near - t.lift) * (1 - Math.exp(-dt * 10))
        t.turn += ((turned === t.c.id ? 1 : 0) - t.turn) * (still ? 1 : 1 - Math.exp(-dt * 11))
        // Turned over, a tile grows until its text is easy to read, and keeps clear of the edges.
        const l = still || turned ? 0 : t.lift, full = Math.max(small || short ? 1.15 : 1.42, t.size), k = t.size + (full - t.size) * t.turn, hw = (TW * full) / 2 + 10, hh = ((TH + 28) * full) / 2 + 10
        const px = t.sx + (Math.max(hw, Math.min(width - hw, t.sx)) - t.sx) * t.turn, py = t.sy + (Math.max(hh, Math.min(height - hh, t.sy)) - t.sy) * t.turn
        t.el.style.transform = `translate(${(px - TW / 2).toFixed(1)}px,${(py - TH / 2).toFixed(1)}px)${Math.abs(k - 1) > 0.002 ? ` scale(${k.toFixed(3)})` : ''}${l > 0.01 ? ` perspective(700px) rotateX(${(-dy * 0.07 * l).toFixed(2)}deg) rotateY(${(dx * 0.07 * l).toFixed(2)}deg) scale(${(1 + 0.07 * l).toFixed(3)})` : ''}`
      }
    }
    return () => cancelAnimationFrame(frame)
  })

  const asOf = $derived(new Date(atlas.stats.collected).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }))
  const some = (n, one, many) => `${n} ${n === 1 ? one : many}`
  const fact = (c) => { const money = atlas.linksOf.get(c.id).filter((l) => l.type === 'investment'), behind = money.filter((l) => l.to === c.id).length; return behind ? some(behind, 'investor', 'investors') : money.length ? `backs ${money.length}` : some(c.degree, 'link', 'links') }
  const facts = new Map(list.map((c) => [c.id, fact(c)]))
</script>

<svelte:window bind:innerHeight={high} bind:innerWidth={wide} onkeydown={key} onpointermove={move} onpointerup={up} onpointercancel={up} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<main bind:this={wall} class="sea" bind:clientWidth={width} bind:clientHeight={height} onpointerdown={down} onpointerleave={() => (mouse = null)} {@attach (el) => { el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel) }}>
  {#if asking}
    <section class="side">
      <a class="back" href="#/sea">Back to Explore</a>
      <h1 class="quiz">Who backs the most AI companies?</h1>
      <div role="status">
        {#if !guess}
          <p>Take a guess. Choose one of these {best.length}.</p>
          <p class="quiet">Counting companies in AI Atlas up to {asOf}, not how much money went in.</p>
        {:else}
          <p class="answer"><b>{shortName(best[0].c)}, with {best[0].n}.</b> {guess === best[0].c.id ? 'You got it.' : `You chose ${shortName(ranked.get(guess).c)}, which backs ${ranked.get(guess).n}.`}</p>
          <p class="quiet">The bigger the tile, the more companies in AI Atlas it has backed, up to {asOf}. Not a full list, and not how much money went in.</p>
        {/if}
      </div>
      {#if guess}
        <div class="proof">
          <h2>{shortName(reading.c)} backs {reading.n}</h2>
          <p>{new Intl.ListFormat('en-GB').format([...reading.to.slice(0, 6).map(shortName), ...(reading.n > 6 ? [`${reading.n - 6} more`] : [])])}.</p>
        </div>
        <p class="acts"><a class="jump" href="#/company/{reading.c.id}/backs">See all {reading.n}, with proof</a><button class="again" onclick={() => { guess = null; look = null }}>Guess again</button></p>
      {/if}
    </section>
  {:else if kind}
    <section class="side kin-side">
      <a class="back" href="#/sea">Back to Explore</a>
      <h1>{kind.many}</h1>
      <p class="answer"><b>{kind.family},</b> {kind.why}.</p>
      <p class="quiet">{kind.count} here, best connected in the middle.{kind.species.length > 1 ? ' Which member of the family each one gets is only for variety.' : ''}</p>
      <details><summary>All {kind.count} as a list</summary><ul>{#each list.filter((c) => c.group === kind.group).toSorted((a, b) => a.name.localeCompare(b.name)) as c (c.id)}<li><a href="#/sea/{c.id}">{shortName(c)}</a></li>{/each}</ul></details>
    </section>
  {/if}
  {#if kind}
    <section class="who" aria-label="What each creature stands for">
      {#each FAMILIES as k (k.id)}<a href={kind === k ? '#/sea' : `#/sea/${k.id}`} aria-current={kind === k ? 'true' : undefined} title="{k.family}: {k.why}"><img src="./sea/{k.species[0]}.webp" alt="" draggable="false" />{k.many}</a>{/each}
    </section>
  {/if}
  {#each tiles as t (t.c.id)}
    <button bind:this={t.el} style:display="none" class={['beast', turned === t.c.id && 'turned', t.c.group === 'Investors' && 'dark', kind && t.c.group !== kind.group && 'far', asking && (ranked.has(t.c.id) ? 'staged' : 'away'), asking && guess && reading.c.id === t.c.id && 'red']}
      onclick={(e) => press(t, e)} onpointerleave={(e) => { if (e.pointerType === 'mouse') unrest() }} tabindex={asking && !ranked.has(t.c.id) ? -1 : 0} onpointermove={(e) => { if (e.pointerType !== 'mouse' || drag) return; rest(t); if (asking && guess && ranked.has(t.c.id)) look = t.c.id }} onfocus={() => { if (!t.el.matches(':focus-visible')) return; rest(t); if (asking && guess && ranked.has(t.c.id)) look = t.c.id }}>
      <span class="leaf"><span class="face"><span class="pic"><i style:animation-delay="{-(t.c.name.length * 0.7) % 5}s"><img src={looks.get(t.c.id).src} alt="" draggable="false" style:transform={looks.get(t.c.id).pose} /></i></span>
      <span class="label"><b class={[shortName(t.c).length > 17 && 'long']}>{shortName(t.c)}</b>{#if asking && ranked.has(t.c.id)}<strong>{guess ? `Backs ${ranked.get(t.c.id).n}` : 'Backs ?'}</strong>{:else}<small>{KINDS[t.c.group].label}, {facts.get(t.c.id)}</small>{/if}</span></span>
      {#if turned === t.c.id}{@const b = back(t.c)}<span class="face back-face">
        <b class={[shortName(t.c).length > 17 && 'long']}>{shortName(t.c)}</b>
        <span class="kin"><u>{KINDS[t.c.group].family}:</u> {KINDS[t.c.group].many === 'Investors' ? 'investors' : KINDS[t.c.group].many}, {KINDS[t.c.group].why}</span>
        {#if b.about || b.place}<span class={['about', b.mix.length && 'brief']}>{[b.about, b.place].filter(Boolean).join('. ')}</span>{/if}
        {#if b.points}
          <span class="figure"><em>{money(b.points.at(-1).value)}</em> {b.title.toLowerCase()}</span>
          <svg viewBox="0 0 164 41" aria-hidden="true"><path d="M3 38H161" /><polygon points="3,38 {b.curve.join(' ')} 161,38" /><polyline points={b.curve.join(' ')} pathLength="1" /><circle cx={b.curve.at(-1).split(',')[0]} cy={b.curve.at(-1).split(',')[1]} r="3" /></svg>
          <span class="dates"><span>{month(b.points[0].date)}</span><span>{month(b.points.at(-1).date)}</span></span>
        {/if}
        {#if b.worth}<span class="now">{b.worth}</span>{/if}
        {#if b.mix.length}<span class="mix">{#each b.mix as m (m.kind)}<span>{m.kind}</span><i><u style:width="{(m.n / b.mix[0].n) * 100}%"></u></i><span>{m.n}</span>{/each}</span>{/if}
        <span class="with"><strong>{b.says} {b.count}</strong>{b.names.join(', ')}{b.more > 0 ? ` and ${b.more} more` : ''}</span>
      </span>{/if}</span>
    </button>
  {/each}
</main>

<style>
  .sea { --tile: #fdfaf2; position: relative; height: calc(100dvh - var(--bar)); min-height: 520px; overflow: hidden; background: #e4d9c2; cursor: grab; touch-action: none; user-select: none; }
  .sea:active { cursor: grabbing; }
  .beast { position: absolute; left: 0; top: 0; width: 190px; height: 212px; padding: 0; border: 0; border-radius: 4px; background: none; color: #211d16; text-align: center; cursor: pointer; will-change: transform; transition: opacity 0.35s; perspective: 900px; }
  .leaf { position: absolute; inset: 0; transform-style: preserve-3d; }
  .face { position: absolute; inset: 0; display: flex; flex-direction: column; border: 1px solid #211d16; border-radius: 4px; background: var(--tile); box-shadow: 0 2px 7px rgb(60 38 10 / 0.22); backface-visibility: hidden; transition: background 0.25s, color 0.25s; }
  /* A hairline inside the edge, like a plate in an old book. */
  .face::after { content: ''; position: absolute; inset: 4px; border: 1px solid currentColor; border-radius: 2px; opacity: 0.22; pointer-events: none; }
  .turned { z-index: 8 !important; opacity: 1 !important; will-change: auto; }
  .turned .leaf { transform: rotateY(180deg); }
  .face.back-face { transform: rotateY(180deg); gap: 5px; padding: 13px 13px 11px; background: #fdfaf2 !important; color: #211d16 !important; text-align: left; font-size: 11px; line-height: 1.35; box-shadow: 0 8px 22px rgb(60 38 10 / 0.35); }
  /* The back is a little taller than the front, to hold more. */
  .face.back-face { inset: -14px 0; }
  .back-face b { font-size: 15px; }
  .back-face b.long { font-size: 13px; }
  .about { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; color: #665e50; }
  .brief { -webkit-line-clamp: 2; line-clamp: 2; }
  .kin { font-size: 10px; line-height: 1.3; }
  .kin u { font-weight: 700; text-decoration: none; }
  .figure { font-size: 10px; white-space: nowrap; }
  .figure em { font-style: normal; font-size: 18px; font-weight: 800; letter-spacing: -0.02em; color: var(--red); }
  /* Nothing on the back may be squeezed to fit. */
  .back-face > * { flex: none; }
  .back-face svg { width: 100%; height: 41px; }
  .back-face path { stroke: #211d16; stroke-width: 0.7; }
  .back-face polyline { fill: none; stroke: var(--red); stroke-width: 1.8; stroke-linejoin: round; stroke-linecap: round; }
  .back-face polygon { fill: var(--red); opacity: 0.12; }
  .back-face circle { fill: var(--red); }
  .back-face .dates { display: flex; justify-content: space-between; margin: -4px 0 0; padding: 0; border: 0; font-size: 9.5px; color: #665e50; }
  .mix { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 3px 7px; margin-top: 3px; font-size: 10.5px; }
  .mix i { height: 8px; }
  .mix u { display: block; height: 100%; background: var(--red); }
  .back-face .with { margin-top: auto; padding-top: 6px; border-top: 1px solid #cdbb9b; }
  .back-face .with strong { display: block; font-size: 11.5px; font-weight: 750; letter-spacing: 0; }
  .pic { flex: 1; min-height: 0; display: grid; place-items: center; padding: 14px 14px 0; }
  .pic i { display: grid; place-items: center; width: 100%; height: 126px; }
  .pic img { max-width: 100%; max-height: 126px; }
  .label { display: flex; flex-direction: column; justify-content: center; height: 62px; padding: 0 8px 6px; }
  .beast b { font-size: 17px; font-weight: 700; line-height: 1.1; letter-spacing: -0.02em; }
  .beast b.long { font-size: 14.5px; }
  .beast small { margin-top: 3px; font-size: 12.5px; line-height: 1.2; opacity: 0.78; }
  .dark .face { background: #211d16; color: #f6ead6; }
  .red { z-index: 2; }
  .red .face { background: var(--red); color: #fff8ea; }
  .red small { opacity: 1; }
  .away { opacity: 0.07; pointer-events: none; }
  .staged { z-index: 3; }
  .beast strong { font-size: 21px; font-weight: 900; line-height: 1.1; letter-spacing: -0.02em; }
  .far { opacity: 0.2; }
  .far:hover { opacity: 0.8; }
  .beast:hover { z-index: 4; }
  section { position: absolute; z-index: 6; background: #fdfaf2; border: 2px solid #211d16; border-radius: 10px; box-shadow: 0 6px 0 #211d16; cursor: auto; user-select: text; }
  h1 { font-size: 40px; font-weight: 900; line-height: 1; letter-spacing: -0.035em; text-wrap: balance; }
  .side h1.quiz { font-size: 33px; overflow-wrap: normal; }
  .answer { margin-bottom: 8px; font-size: 18px; line-height: 1.35; }
  .jump:hover { background: var(--red); border-color: var(--red); }
  .who { left: 50%; bottom: 20px; display: grid; grid-template-columns: repeat(8, 1fr); gap: 2px; width: min(920px, calc(100% - 32px)); padding: 6px; transform: translateX(-50%); box-shadow: 0 4px 0 #211d16; }
  .who a { display: grid; justify-items: center; gap: 4px; padding: 6px 2px 7px; border-radius: 5px; color: #211d16; font-size: 13px; font-weight: 600; line-height: 1.1; text-align: center; text-decoration: none; }
  .who img { width: 64px; height: 44px; object-fit: contain; }
  .who a:hover { background: #f0dfbf; }
  .who a[aria-current] { background: #211d16; color: #fdfaf2; }
  .side { left: 24px; top: 24px; width: 364px; max-height: calc(100% - 54px); padding: 20px 24px 22px; overflow-y: auto; }
  .side h1 { margin: 12px 0 8px; font-size: 38px; overflow-wrap: anywhere; }
  .side a { font-size: 15px; }
  .quiet { font-size: 14.5px; line-height: 1.4; color: #665e50; }
  .proof { margin: 16px 0; padding: 16px 0; border: solid #211d16; border-width: 2px 0; }
  .proof h2 { font-size: 19px; line-height: 1.2; color: var(--red); }
  .proof p { margin: 8px 0; font-size: 16px; line-height: 1.4; }
  .jump { display: inline-block; text-decoration: none; }
  .again { min-height: 40px; padding: 0; border: 0; background: none; font-size: 15px; text-decoration: underline; }
  /* The next step stays in reach however long the text above it is. */
  .acts { position: sticky; bottom: -22px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin: 0 0 -22px; padding: 10px 0 20px; background: #fdfaf2; }
  details { margin-top: 12px; font-size: 15px; }
  summary { font-weight: 650; cursor: pointer; }
  details ul { columns: 2; margin-top: 8px; }
  details li { padding: 3px 0; break-inside: avoid; }
  @media (prefers-reduced-motion: no-preference) {
    .leaf { transition: transform 0.5s cubic-bezier(0.3, 0.8, 0.3, 1); }
    .back-face polyline { stroke-dasharray: 1; animation: draw 0.9s 0.25s ease-out backwards; }
    @keyframes draw { from { stroke-dashoffset: 1; } }
    .pic i { animation: swim 5s ease-in-out infinite; }
    @keyframes swim { 0%, 100% { transform: translateY(3px) rotate(-1.6deg); } 50% { transform: translateY(-4px) rotate(1.6deg); } }
  }
  @media (max-width: 899px) {
    .who { bottom: 12px; grid-template-columns: repeat(4, 1fr); padding: 4px; }
    .who a { gap: 2px; padding: 3px 1px 4px; font-size: 11.5px; }
    .who img { width: 44px; height: 28px; }
    .kin-side { bottom: 136px !important; }
    .label small { display: none; }
    .label b { font-size: 23px; }
    .label b.long { font-size: 19px; }
    .side { left: 10px; right: 10px; top: auto; bottom: 14px; width: auto; max-height: 45%; padding: 14px 18px 16px; }
    .acts { bottom: -16px; margin-bottom: -16px; padding: 8px 0 14px; }
    .side h1 { margin: 6px 0 4px; font-size: 28px; }
    .proof { margin: 10px 0; padding: 10px 0; }
  }
  /* Short phones: room for the buttons and the strip comes first. */
  @media (max-width: 899px) and (max-height: 720px) {
  }
  /* A phone on its side. */
  @media (max-height: 499px) and (orientation: landscape) {
    .sea { min-height: 0; }
    .label small, .kin-side .quiet { display: none; }
    .label b { font-size: 23px; }
    .label b.long { font-size: 19px; }
    .side { left: 12px; right: auto; top: 12px; bottom: auto !important; width: 300px; max-height: calc(100% - 24px); padding: 12px 16px; }
    .side h1, .side h1.quiz { margin: 4px 0; font-size: 25px; }
    .kin-side { max-height: calc(100% - 92px); }
    .proof { margin: 8px 0; padding: 8px 0; }
    .acts { flex-wrap: nowrap; gap: 10px; bottom: -12px; margin-bottom: -12px; padding: 6px 0 10px; }
    .acts > * { font-size: 13px; white-space: nowrap; }
    .acts .jump { padding: 4px 9px 5px; }
    .side p { font-size: 14px; }
    .who { bottom: 8px; grid-template-columns: repeat(8, 1fr); padding: 3px; }
    .who a { padding: 2px; font-size: 11px; }
    .who img { width: 40px; height: 26px; }
  }
</style>
