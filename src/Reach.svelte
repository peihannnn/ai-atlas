<script>
  // A company's page: one arm, close up. It winds down the page, grows as you
  // scroll, and leans towards whichever relationship you point at.
  import { SHAPES, describe, evidenceDate, neighbours, sideOf } from './lib/atlas.js'
  import { createInk } from './lib/ink.js'
  import { finish, trace } from './lib/octopus.js'
  import Quote from './Quote.svelte'
  import Trend from './Trend.svelte'
  let { atlas, company, evidence, section } = $props()
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const TITLES = { investors: 'Investors', in: 'Flowing in', out: 'Reaching out', beside: 'Side by side' }
  const NOTES = { investors: 'Who put money in. A stake is not control', in: 'Owners, suppliers and former employers', out: 'What it funds, buys and supplies, and where its people went', beside: 'Partners, rivals and lawsuits' }
  let shown = $state({ investors: 8, in: 8, out: 8, beside: 8 }), hover = $state(null)
  const mine = $derived(atlas.linksOf.get(company.id))
  const sides = $derived(Object.keys(TITLES).map((id) => ({ id, list: neighbours(atlas, company.id, mine.filter((l) => sideOf(l, company.id) === id)) })).filter((s) => s.list.length))
  const best = (l) => l.evidence.map((i) => evidence[i]).toSorted((a, b) => !!b.quote - !!a.quote || evidenceDate(b) - evidenceDate(a))
  const series = $derived(atlas.series[company.id]), round = $derived(atlas.rounds[company.id])
  const money = $derived(mine.filter((l) => l.type === 'investment').length)
  const name = $derived(company.name.replace(/ \(.*/, ''))
  const place = $derived([company.city, company.country].filter(Boolean).join(', '))

  function draw(canvas) {
    const pen = createInk(canvas)
    if (!pen) return
    let frame = 0, path = [], stops = [], reach = 0, lean = 0, leanAt = 0, before = performance.now(), mouse = null, light = 0, page = canvas.parentElement
    function measure() {
      const wide = innerWidth > 900, box = page.getBoundingClientRect(), mid = wide ? box.width / 2 : 26
      const all = [...page.querySelectorAll('[data-stop]')].map((el) => { const b = el.getBoundingClientRect(); return { el, y: b.top - box.top + Math.min(46, b.height / 2), side: +el.dataset.stop } })
      stops = all
      const start = wide ? [[mid + 190, -90], [mid + 120, 120], [mid + 20, 330]] : [[mid + 10, -60], [mid, 160]]
      const ys = all.filter((s) => s.y > start.at(-1)[1] + 60), end = (ys.at(-1)?.y ?? 500) + (wide ? 190 : 120)
      const points = [...start, ...ys.map((s) => [mid + (wide ? s.side * 32 : s.side ? 5 : -4), s.y]), [mid + (wide ? -30 : 0), end]]
      path = trace(points, wide ? 1 : 0, 7, 1.15)
      const R = wide ? 82 : 21
      path.forEach((p, i) => { const t = i / (path.length - 1); p.full = R * (1 - t) ** 0.62 + (wide ? 5 : 2) })
      wake()
    }
    function paint(now) {
      frame = 0
      const dt = Math.min(0.05, (now - before) / 1000), time = still ? 1 : now / 1000, soft = still ? 1 : 1 - Math.exp(-dt * 5); before = now
      const top = scrollY - page.offsetTop, h = innerHeight, w = page.clientWidth, wide = innerWidth > 900
      // The tip stays a little ahead of what you are reading.
      const atEnd = scrollY + h > document.documentElement.scrollHeight - 80
      const goal = still || atEnd ? 1e6 : top + h * 0.98, last = path.length ? Math.max(...path.slice(-60).map((p) => p.y)) : 0
      reach += (Math.min(goal, last + 400) - reach) * soft * 0.7
      const at = hover === null ? null : stops[hover]
      if (at) leanAt = at.y
      lean += ((at ? at.side * (wide ? 34 : 4) : 0) - lean) * soft
      const sway = wide ? 9 : 2.5, tail = wide ? 260 : 130
      const line = finish(path.map((p, i) => ({ x: p.x + Math.sin(p.y / 170 - time * 0.9) * sway + lean * Math.exp(-(((p.y - leanAt) / 150) ** 2)), y: p.y, full: p.full, r: p.full * Math.max(0, Math.min(1, (reach - p.y) / tail)) * (1 + 0.02 * Math.sin(i / 9 - time * 2)) })))
      stops.forEach((s) => s.el.classList.toggle('held', s.y < reach - tail * 0.25))
      light += ((mouse ? 0.45 : 0) - light) * soft
      pen.begin(w, h, { x: 0, y: -top, k: 1 }, mouse ? [mouse[0], mouse[1] + top, light] : [0, 0, 0])
      const from = Math.max(0, line.findIndex((p) => p.y > top - 160)), to = line.findLastIndex((p) => p.y < top + h + 160)
      pen.limb(line.slice(from, to + 1), { seed: 40 + (company.name.length * 7) % 40, side: wide ? -1 : 1, cell: wide ? 9 : 6, tone: at ? 0.42 : 1, spot: at ? [w / 2, at.y, 190] : [0, 0, 0] })
      if (!still) frame = requestAnimationFrame(paint)
    }
    const wake = () => { if (!frame) frame = requestAnimationFrame(paint) }
    const point = (e) => { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY - canvas.getBoundingClientRect().top] : null; wake() }
    const watch = new ResizeObserver(measure)
    watch.observe(page); measure()
    addEventListener('scroll', wake, { passive: true }); addEventListener('pointermove', point)
    $effect(() => { void [hover, shown.investors, shown.in, shown.out, shown.beside]; wake() })
    return () => { cancelAnimationFrame(frame); frame = 1; watch.disconnect(); removeEventListener('scroll', wake); removeEventListener('pointermove', point); pen.end() }
  }
  // A link to one section opens all of it, once the page has settled at the top.
  $effect(() => {
    if (!Object.hasOwn(TITLES, section ?? '')) return
    shown[section] = Infinity
    const frame = requestAnimationFrame(() => document.getElementById(`side-${section}`)?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  })
  // Number every stop on the arm, so pointing at one can bend it.
  const rows = $derived.by(() => { let n = 0; return sides.map((s) => ({ ...s, knot: n++, items: s.list.slice(0, shown[s.id]).map((x, i) => ({ ...x, stop: n++, right: i % 2 === 1 })) })) })
</script>

<main class="reach">
  <canvas {@attach draw} aria-hidden="true"></canvas>
  <section class="hero">
    <div>
      <p class="kind"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d={SHAPES[company.group]} /></svg>{company.group}</p>
      <h1 style="font-size:clamp(40px, {Math.min(7, 62 / Math.max(...name.split(' ').map((w) => w.length), 6))}vw, 104px)">{name}</h1>
      <p class="small">{[place, company.founded && `founded ${company.founded}`].filter(Boolean).join(', ')}</p>
      {#if company.description}<p class="about">{company.description[0].toUpperCase() + company.description.slice(1)}.</p>{/if}
      {#if company.founders.length}<p class="small">Founders: {company.founders.slice(0, 5).join(', ')}{company.founders.length > 5 ? ` and ${company.founders.length - 5} more` : ''}</p>{/if}
      <p class="ways">{#if money >= 3}<a class="solid" href="#/octopus/{company.id}">See it as the octopus</a>{/if}<a class="pill" href="#/network/{company.id}">Find it on the map</a></p>
    </div>
    <div class="figures">
      {#if series?.valuation?.length > 1}<Trend title="Valuation" points={series.valuation} />{/if}
      {#if series?.revenue?.length > 1}<Trend title="Yearly revenue rate" points={series.revenue} />{/if}
      {#if round}<p class="small">{round.round}: raised {round.total.toLowerCase()}, valuation {round.valuation.toLowerCase()}. {round.note} <a href={round.source} target="_blank" rel="noreferrer">Source</a></p>{/if}
      {#if !series && !round && mine.length}<p class="tally"><b>{company.degree}</b> {company.degree === 1 ? 'company' : 'companies'} linked, each with a source</p>{/if}
    </div>
  </section>

  {#if !mine.length}<p class="empty">No sourced link from {name} to another company yet. That means no sentence was found, not that there is no relationship.</p>{/if}
  <div class="trail">
    {#each rows as s (s.id)}
      <div class="knot" id="side-{s.id}" data-stop="0"><h2>{TITLES[s.id]} <b>{s.list.length}</b></h2><p>{NOTES[s.id]}</p></div>
      {#each s.items as n (n.company.id)}
        <article class={[n.right ? 'right' : 'left', hover === n.stop && 'on']} data-stop={n.right ? 1 : -1} onpointerenter={() => (hover = n.stop)} onpointerleave={() => (hover = null)}>
          <h3><svg width="13" height="13" viewBox="0 0 12 12" aria-hidden="true"><path d={SHAPES[n.company.group]} /></svg><a href="#/company/{n.company.id}">{n.company.name}</a></h3>
          {#each n.links as l (l.type + l.from)}
            {@const items = best(l)}
            <p class="how">{describe(atlas, l)}</p>
            <Quote item={items[0]} companies={[company, n.company]} />
            {#if items.length > 1}<details><summary>{items.length - 1} more {items.length === 2 ? 'source' : 'sources'}</summary>{#each items.slice(1) as item}<Quote {item} companies={[company, n.company]} />{/each}</details>{/if}
          {/each}
        </article>
      {/each}
      {#if s.list.length > shown[s.id]}<button class="grow" data-stop="0" onclick={() => (shown[s.id] += 12)}>Grow the arm: {Math.min(12, s.list.length - shown[s.id])} more of {s.list.length}</button>{/if}
    {/each}
  </div>
  {#if company.wiki}<p class="small source"><a href={company.wiki} target="_blank" rel="noreferrer">Wikipedia article used</a></p>{/if}
</main>

<style>
  .reach { position: relative; overflow: clip; padding-bottom: 200px; }
  canvas { position: fixed; left: 0; top: 0; width: 100%; height: 100vh; pointer-events: none; }
  .hero, .trail, .empty, .source { position: relative; max-width: 1280px; margin: 0 auto; padding: 0 40px; }
  .hero { display: grid; grid-template-columns: 1fr 1fr; gap: 380px; min-height: 540px; padding-top: 72px; }
  .hero h1 { margin: 14px 0 16px -3px; line-height: 0.95; font-weight: 700; letter-spacing: -0.035em; overflow-wrap: normal; }
  .kind { display: flex; align-items: center; gap: 9px; }
  svg { flex: none; fill: var(--ink); }
  .about { margin: 18px 0 10px; font-size: 19px; line-height: 1.4; }
  .ways { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 26px; }
  .ways .pill { min-height: 37px; }
  .tally { max-width: 11ch; margin-left: auto; margin-top: 60px; font-size: 18px; color: var(--muted); }
  .tally b { display: block; font-size: 84px; line-height: 1; letter-spacing: -0.04em; color: var(--ink); }
  .trail { display: flex; flex-direction: column; }
  .knot { scroll-margin-top: calc(var(--bar) + 28px); align-self: center; margin: 70px 0 46px; padding: 11px 22px 13px; border: 1px solid var(--ink); background: var(--paper); text-align: center; }
  .knot h2 { font-size: 30px; }
  .knot b { font-weight: 400; color: var(--muted); }
  .knot p { font-size: 14px; color: var(--muted); }
  article { width: calc(50% - 165px); padding: 0 0 6px; margin-bottom: 26px; opacity: 0.12; transform: translateY(18px); transition: opacity 0.5s, transform 0.5s; }
  article + article { margin-top: -46px; }
  article.right { align-self: flex-end; }
  article:global(.held) { opacity: 1; transform: none; }
  h3 { display: flex; align-items: center; gap: 10px; font-size: 25px; }
  h3 a { text-decoration: none; }
  article.left h3 { flex-direction: row-reverse; justify-content: flex-start; }
  article.left { text-align: right; }
  .on h3 a { background: var(--ink); color: var(--paper); box-shadow: 0 0 0 5px var(--ink); }
  .how { margin-top: 8px; font-size: 14px; color: var(--muted); }
  .grow { align-self: center; margin: 26px 0 10px; padding: 11px 20px; border: 1px solid var(--ink); background: var(--paper); }
  .grow:hover { background: var(--ink); color: var(--paper); }
  .empty { padding-top: 40px; font-size: 20px; }
  .source { margin-top: 90px; }
  @media (max-width: 900px) {
    .hero, .trail, .empty, .source { padding: 0 18px 0 68px; }
    .hero { display: block; min-height: 0; padding-top: 34px; }
    .figures { margin-top: 26px; }
    .tally { margin: 0; max-width: none; }
    .tally b { font-size: 54px; }
    .knot { scroll-margin-top: 132px; align-self: stretch; margin: 46px 0 28px; text-align: left; }
    article, article.right { width: 100%; align-self: auto; text-align: left; }
    article.left { text-align: left; }
    article + article { margin-top: 6px; }
    article.left h3 { flex-direction: row; }
    .grow { align-self: stretch; }
  }
  @media (prefers-reduced-motion: reduce) { article { opacity: 1; transform: none; } }
</style>
