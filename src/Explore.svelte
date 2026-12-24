<script>
  // Explore: one company in the middle, and the companies it is tied to around it. Investors are above and
  // the companies it backs are below, so the direction of the money can be read at a glance.
  // Everything a visitor can choose is in the address: see exploreHash in lib/explore.js.
  import { tick, untrack } from 'svelte'
  import { kindOf, tieOf } from './lib/atlas.js'
  import { FILTERS, ONE_WAY, START, VERB, along, alsoWork, claimOf, countsOf, exploreHash, firstOf, layout, pairsOf, readLink, recordKey, sample } from './lib/explore.js'
  import { recordsOf } from './lib/journey.js'
  import { KINDS, creatures } from './lib/creatures.js'
  import { shortName } from './lib/world.js'
  import Inspector from './Inspector.svelte'
  let { atlas, evidence, id = null, to = null, query = {}, onsearch } = $props()

  const focus = $derived(atlas.byId.get(id ?? START)), name = $derived(shortName(focus)), looks = $derived(creatures(atlas))
  const filter = $derived(FILTERS.some((f) => f.id === query.filter) ? query.filter : 'all')
  const kind = $derived(FILTERS.find((f) => f.id === filter)), cash = $derived(filter === 'funded' || filter === 'backs')
  const counts = $derived(countsOf(atlas, focus.id)), every = $derived(pairsOf(atlas, focus.id, filter))
  // Investors that also work with the company: the one question that narrows the investor view.
  const both = $derived(filter === 'funded' ? alsoWork(every) : []), also = $derived(query.also === 'works' && both.length > 0)
  const pairs = $derived(also ? both : every)
  // The chosen neighbour, even if the filter would leave it out.
  const pair = $derived(to ? pairsOf(atlas, focus.id).find((p) => p.id === to) ?? null : null)
  const main = $derived(every.find((p) => p.id === to)?.link ?? null)
  // The link being read. It is a preview when it belongs to another view: the map keeps its own line.
  const link = $derived(pair && (pair.links.find((l) => l.type === query.type && (!query.from || l.from === query.from)) ?? main ?? pair.link))
  const group = $derived(link && tieOf(link, focus.id)), preview = $derived(!!link && filter !== 'all' && group !== filter)
  const drawn = $derived(preview ? main : link)

  let high = $state(innerHeight), wide = $state(innerWidth), w = $state(0), h = $state(0), ready = $state(0)
  const phone = $derived(wide < 900), flat = $derived(high < 500 && wide > high)
  // On its side, a phone is too low for the map.
  const view = $derived(flat ? 'list' : query.view === 'list' ? 'list' : 'map')
  const pen = document.createElement('canvas').getContext('2d')
  const measure = (text, size) => { pen.font = size > 24 ? `700 ${size}px Baskerville, Georgia, serif` : `700 ${size}px 'Libre Franklin', Arial, sans-serif`; return pen.measureText(text).width }
  document.fonts?.ready.then(() => ready++)

  // Beside the evidence panel, a small screen has room for the phone's map only.
  const tight = $derived(wide < (pair ? 1366 : 980))
  const shown = $derived.by(() => {
    return sample(pairs, filter, tight, to).map((p) => (p.id === to && drawn ? { ...p, link: drawn } : p))
  })
  const map = $derived((void ready, w && h ? layout({ shown, name, w, h, small: tight, filter, measure, says }) : null))
  // The companies picked for their records, without the one that is there because it was chosen.
  const extra = $derived(!!to && shown.some((p) => p.id === to) && !sample(pairs, filter, tight).some((p) => p.id === to))

  // ---- Moving through it. Each step is one step of the Back button; only the record and the kind of tie replace it.
  const here = () => ({ focus: focus.id, pair: pair?.id, type: query.type, from: query.from, record: query.record, filter, also: also ? 'works' : null, view: query.view })
  function go(change, instead = false) {
    const next = exploreHash({ ...here(), ...change }); if (next === location.hash) return
    if (moved && !('filter' in change)) arrived().then(keep)
    if (instead) location.replace(next); else location.hash = next
  }
  const first = (l) => (firstOf(readLink(atlas, evidence, l))?.e ?? recordsOf(evidence, l)[0])
  const pick = (l) => ({ type: l.type, from: l.from, record: recordKey(first(l)) })
  // Another view keeps the chosen company if it has a place there, and lets go of it if not.
  function show(id) {
    const p = pairsOf(atlas, focus.id, id).find((p) => p.id === to)
    go({ filter: id, also: null, ...(!pair ? {} : !p ? { pair: null } : id === 'all' || tieOf(link, focus.id) === id ? {} : pick(p.link)) })
  }
  // Opening a preview is a step of its own, so Back returns to the same dated record.
  async function look(l) { const next = arrived(); go(pick(l)); await next; history.replaceState({ ...history.state, looked: true }, ''); settle() }
  function unlook() { if (history.state?.looked) history.back(); else if (main) go(pick(main), true); arrived().then(settle) }
  // Showing it on the map takes the preview's place in the history: Back then returns to where the preview began.
  async function place() { const next = arrived(), instead = !!history.state?.looked; go({ filter: group, also: null }, instead); await next; settle() }
  const settle = () => { if (phone) scrollTo(0, 0); document.getElementById('claim')?.focus({ preventScroll: true }) }
  // The browser announces a new address a moment after it is set.
  const arrived = () => new Promise((done) => addEventListener('hashchange', () => tick().then(done), { once: true }))
  let opened = null, scrolled = 0
  async function select(p) {
    if (p.id === pair?.id) return document.getElementById('claim')?.focus({ preventScroll: true })
    opened = `[data-id="${p.id}"]`; if (!pair) scrolled = scrollY
    const next = arrived(); go({ pair: p.id, ...pick(p.link) }); await next
    settle()
  }
  async function close() {
    const back = opened ?? `[data-id="${to}"]`, y = scrolled
    const next = arrived(); go({ pair: null }); await next
    if (phone) scrollTo(0, y)
    document.querySelector(back)?.focus({ preventScroll: true }); opened = null
  }
  function key(e) { if (e.key === 'Escape' && pair && !document.querySelector('dialog[open], :popover-open')) close() }

  // ---- Panning and zooming, remembered for this step of the browser's history.
  let cam = $state({ x: 0, y: 0, k: 1 }), drag = $state(null), dragged = false
  const moved = $derived(cam.x || cam.y || cam.k !== 1)
  $effect(() => { void focus.id; void filter; untrack(() => { const was = history.state?.cam; cam = was && was.w === wide ? { x: was.x, y: was.y, k: was.k } : { x: 0, y: 0, k: 1 } }) })
  const keep = () => history.replaceState({ ...history.state, cam: { ...cam, w: wide } }, '')
  const hold = (c) => ({ k: c.k, x: Math.max(-w * c.k * 0.6, Math.min(w * c.k * 0.6, c.x)), y: Math.max(-h * c.k * 0.6, Math.min(h * c.k * 0.6, c.y)) })
  function zoom(by) { const k = Math.max(0.6, Math.min(2.2, cam.k * by)); cam = hold({ k, x: (cam.x * k) / cam.k, y: (cam.y * k) / cam.k }); keep() }
  function recenter() { cam = { x: 0, y: 0, k: 1 }; keep() }
  function down(e) { dragged = false; if (e.button || e.target.closest('button') || (e.pointerType !== 'mouse' && cam.k === 1)) return; drag = { x: e.clientX, y: e.clientY, cam } }
  function move(e) { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!dragged && Math.hypot(dx, dy) < 5) return; dragged = true; cam = hold({ k: drag.cam.k, x: drag.cam.x + dx, y: drag.cam.y + dy }) }
  function up() { if (drag && dragged) keep(); drag = null }
  function wheel(e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.004)) }

  let over = $state(null), find = $state(''), order = $state('records')
  $effect(() => { void focus.id; void filter; find = '' })
  const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  // What the table says about each company: the latest confirmed round, or the record chosen for it.
  const table = $derived(view !== 'list' ? [] : pairs.map((p) => {
    const read = cash ? readLink(atlas, evidence, p.link) : [], mine = cash && p.id === to && !preview ? read.find((x) => x.key === query.record) : null
    return { ...p, row: mine ?? firstOf(read), chosen: !!mine && mine !== firstOf(read), n: p.links.reduce((s, l) => s + l.evidence.length, 0) }
  }))
  const rows = $derived(table.filter((p) => !plain(find) || [p.company.name, ...p.company.names].some((n) => plain(n).includes(plain(find))))
    .toSorted((a, b) => (order === 'name' ? shortName(a.company).localeCompare(shortName(b.company)) : order === 'date' ? (b.row?.order ?? 0) - (a.row?.order ?? 0) : 0)))
  const kinds = (p) => [...new Set(p.links.filter((l) => l !== p.link && tieOf(l, focus.id) !== filter).map(kindOf))].join(', ')
  const tally = (p) => [...Map.groupBy(p.links, (l) => kindOf(l).toLowerCase())].map(([k, ls]) => many(ls.reduce((s, l) => s + l.evidence.length, 0), `${k} record`, `${k} records`)).join(' · ')
  const path = (c) => `M${c[0]}C${c[1]} ${c[2]} ${c[3]}`
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`
  const says = (p) => claimOf(atlas, p.link)
</script>

<svelte:window bind:innerHeight={high} bind:innerWidth={wide} onkeydown={key} onpointermove={move} onpointerup={up} onpointercancel={up} />

{#snippet beast(c, size)}<img src={looks.get(c.id).src} alt="" draggable="false" style:width="{size * 1.25}px" style:height="{size}px" />{/snippet}

<main class={['explore', pair && 'open', flat && 'flat']}>
  <div class="main">
    <div class={['head', phone && pair && 'sr']}>
      <div class="title">
        {#if !tight && high > 820}<p class="eyebrow">Relationship map</p>{/if}
        <h1>{tight ? kind.short(name) : kind.ask(name)}</h1>
        {#if !(phone && pair)}<a class="profile" href="#/company/{focus.id}">Company profile</a>{/if}
        {#if pairs.length}
          <p class="total" role="status">
            {#if view === 'map' && map && map.nodes.length < pairs.length}<span>{tight ? '' : 'Showing '}<b>{map.nodes.length} of {pairs.length} {pairs.length === 1 ? kind.one : kind.more}</b></span>
              <button class="all" onclick={() => go({ view: 'list' })}>{tight ? 'View all' : `View all ${pairs.length} in a list`}<svg viewBox="0 0 20 12" aria-hidden="true"><path d="M0 6h18M13 1l5 5-5 5" /></svg></button>
              {#if !pair || wide > 1600}<span class="why">{filter === 'all' ? `The best documented of each kind.${tight ? '' : ' One company can be in several groups.'}` : tight ? `Picked by number of records${cash ? ', not by money' : ''}${extra ? ', plus the one you chose' : ''}.` : `Those with the most records here${cash ? ', not the largest sums' : ''}${extra ? ', and the one you chose' : ''}.`}</span>{/if}
            {:else}<span><b>{many(pairs.length, kind.one, kind.more)}</b>{also ? ' that also work with ' + name : ''}</span>{/if}
          </p>
        {/if}
      </div>
      {#if counts.all && !(phone && pair)}
        <div class="controls">
          {#if tight}
            <label class="which"><span class="sr">Which relationships to show</span><select value={filter} onchange={(e) => show(e.currentTarget.value)}>{#each FILTERS as f (f.id)}<option value={f.id} disabled={!counts[f.id]}>{f.id === 'all' ? 'All relationships' : `${f.name} (${counts[f.id]})`}</option>{/each}</select><svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" /></svg></label>
          {:else}
            <div class="filters" role="group" aria-label="Which relationships to show">{#each FILTERS as f (f.id)}<button aria-pressed={filter === f.id} disabled={!counts[f.id]} onclick={() => show(f.id)}>{f.name}{#if f.id !== 'all'}<span>{counts[f.id]}</span>{/if}</button>{/each}</div>
          {/if}
          {#if !flat}<div class="switch" role="group" aria-label="Show as">{#each [['map', 'Map'], ['list', 'List']] as [v, label] (v)}<button aria-pressed={view === v} onclick={() => go({ view: v === 'list' ? 'list' : null })}>{label}</button>{/each}</div>{/if}
        </div>
        {#if both.length}<p class="question">{#if also}<span>Showing only the investors that also work with {name}, as a partner or supplier.</span><button onclick={() => go({ also: null, ...(pair && !every.some((p) => p.id === to) ? { pair: null } : {}) })}>Show all investors</button>
          {:else}<button onclick={() => go({ also: 'works', ...(pair && !both.some((p) => p.id === to) ? { pair: null } : {}) })}>Which investors also work with {name}? <b>{both.length}</b></button>{/if}</p>{/if}
      {/if}
    </div>

    {#if !counts.all}
      <div class="empty"><p>We have no recorded connections for {name}. The sentence may not exist in our sources, or our program may have missed it.</p><p><a class="solid" href="#/company/{focus.id}">Open its profile</a> <button class="solid" onclick={onsearch}>Search for another</button></p></div>
    {:else if phone && pair}
      {@const [a, b] = [link.from, link.to].map((x) => atlas.byId.get(x))}
      <div class="duo"><span class={[a.id === pair.id && 'on']}>{@render beast(a, 44)}<b>{shortName(a)}</b></span><span class="between"><svg viewBox="0 0 120 14" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path d={ONE_WAY.has(link.type) ? 'M0 7H108' : 'M0 7H120'} class={link.type} />{#if ONE_WAY.has(link.type)}<path class="tip" d="M120 7 106 1v12z" />{/if}</svg></span><span class={[b.id === pair.id && 'on']}>{@render beast(b, 44)}<b>{shortName(b)}</b></span>
        <button class="shut" aria-label="Close this relationship" onclick={close}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" /></svg></button></div>
    {:else if !pairs.length}
      <div class="empty"><p>{filter === 'funded' ? `We have no recorded investors in ${name}.` : filter === 'backs' ? `We have no recorded investments by ${name}.` : `We have no recorded ties of this kind for ${name}.`} That is a gap in our sources, not proof that there are none.</p><p><button class="solid" onclick={() => show('all')}>Show all of its connections</button></p></div>
    {:else if view === 'map'}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class={['field', tight && 'tight', drag && dragged && 'held', cam.k !== 1 && 'zoomed']} style:min-height={phone && map ? `${map.need}px` : undefined} bind:clientWidth={w} bind:clientHeight={h} onpointerdown={down} {@attach (el) => { el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel) }}>
        {#if map}
          <div class="stage" style:transform="translate({cam.x}px, {cam.y}px) scale({cam.k})">
            <svg width={w} height={h} aria-hidden="true">
              <defs>{#each ['', 'hot'] as c (c)}<marker id="tip{c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth={c ? 11 : 12} markerHeight={c ? 11 : 12} markerUnits="userSpaceOnUse" orient="auto"><path class="tip {c}" d="M0 0 10 5 0 10z" /></marker>{/each}</defs>
              {#each map.edges as e (e.id)}{@const n = map.nodes.find((x) => x.id === e.id)}{@const line = path(n.link.to === n.id ? e.c.toReversed() : e.c)}
                <path class={['line', n.link.type, over === e.id && 'near', e.id === to && 'hot']} d={line} marker-end={ONE_WAY.has(n.link.type) ? `url(#tip${e.id === to || over === e.id ? 'hot' : ''})` : undefined} />
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
                <path class="touch" d={line} onpointerenter={() => (over = e.id)} onpointerleave={() => (over = null)} onclick={() => !dragged && select(n)} />
              {/each}
            </svg>
            <div class="centre" style:left="{map.focus.x}px" style:top="{map.focus.y}px">{@render beast(focus, map.focus.art)}<b style:font-size="{map.focus.size}px">{#each map.focus.lines as l (l)}<span>{l}</span>{/each}</b>{#if !tight}<small>{KINDS[focus.group].label}</small>{/if}</div>
            {#each map.nodes as n (n.id)}
              <button class={['beast', n.id === to && 'hot', over === n.id && 'near']} data-id={n.id} aria-pressed={n.id === to} aria-label="{says(n)}. {KINDS[n.company.group].label}. Show the evidence." style:left="{n.x}px" style:top="{n.y}px" style:width="{n.wide}px"
                onpointerenter={() => (over = n.id)} onpointerleave={() => (over = null)} onfocus={() => (over = n.id)} onblur={() => (over = null)} onclick={() => select(n)}>
                {@render beast(n.company, n.art)}<b style:font-size="{map.size}px">{#each n.lines as l (l)}<span>{l}</span>{/each}</b>{#if !tight}<small>{KINDS[n.company.group].label}</small>{/if}</button>
            {/each}
            {#if !cash}{#each map.edges as e (e.id)}{@const n = map.nodes.find((x) => x.id === e.id)}{@const [x, y] = along(e.c, e.t)}
              <button class={['verb', e.beside && 'beside', e.id === to && 'hot', over === e.id && 'near']} tabindex="-1" aria-hidden="true" style:left="{x}px" style:top="{y}px" onpointerenter={() => (over = e.id)} onpointerleave={() => (over = null)} onclick={() => select(n)}>{VERB[n.link.type]}</button>
            {/each}{/if}
            {#each map.edges.filter((e) => e.id === over) as e (e.id)}<span class="sentence" aria-hidden="true" style:left="{e.at[0]}px" style:top="{e.at[1]}px">{says(map.nodes.find((x) => x.id === e.id))}</span>{/each}
          </div>
        {/if}
      </div>
    {:else}
      <div class="list">
        <div class="tools"><input type="search" aria-label="Find in this list" placeholder={filter === 'funded' ? 'Find an investor' : 'Find a company'} bind:value={find} />
          <label>Sort by <select bind:value={order}><option value="records">Most records</option><option value="name">Name</option>{#if cash}<option value="date">Latest date</option>{/if}</select></label></div>
        {#if cash}
          <div class="table" role="table" aria-label={kind.ask(name)}>
            <div class="tr th" role="row"><span role="columnheader">{filter === 'funded' ? 'Investor' : 'Company'}</span><span role="columnheader">Latest recorded round</span><span role="columnheader">{filter === 'funded' ? 'Investor’s contribution' : `${name}’s contribution`}</span><span role="columnheader">Other ties</span><span role="columnheader">Evidence</span></div>
            {#each rows as p (p.id)}
              <div class={['tr', p.id === to && 'hot']} role="row"><span class="who" role="cell">{@render beast(p.company, 40)}<button data-id={p.id} aria-pressed={p.id === to} aria-label="{says(p)}. Show the evidence." onclick={() => select(p)}><b>{shortName(p.company)}</b><small>{KINDS[p.company.group].label}</small></button></span>
                <span class="round" role="cell"><b>{p.row.brief ?? 'No date recorded'}</b><small>{p.row.what}{p.chosen ? ' · the one you chose' : ''}{p.row.e.reported ? ' · press report' : ''}{p.row.brief && !p.row.dated ? ' · date of the report' : ''}</small></span>
                <span class="sum" role="cell"><i class="only">Contribution</i> {p.row.share}</span><span class="ties" role="cell">{#if kinds(p)}<i class="only">Also:</i> {kinds(p)}{:else}<i class="none-yet">None recorded</i>{/if}</span><span class="see" role="cell">{tally(p)}</span></div>
            {:else}<p class="nothing">No {kind.one} matches “{find}”.</p>{/each}
          </div>
        {:else}
          <ul>{#each rows as p (p.id)}
            <li><button class={[p.id === to && 'hot']} data-id={p.id} aria-pressed={p.id === to} onclick={() => select(p)}>{@render beast(p.company, 40)}<span><b>{shortName(p.company)}</b><small>{KINDS[p.company.group].label}</small></span><span class="claim">{says(p)}{#if p.links.length > 1}<small>Also: {[...new Set(p.links.slice(1).map(kindOf))].join(', ')}</small>{/if}</span><span class="see">{many(p.n, 'record', 'records')}</span></button></li>
          {:else}<li class="nothing">No connection of {name} matches “{find}”.</li>{/each}</ul>
        {/if}
      </div>
    {/if}

    {#if view === 'map' && pairs.length && !(phone && pair)}
      <div class="foot">
        {#if kind.key}{@const [a, b] = kind.key(name)}<span class="legend">{a}<svg viewBox="0 0 34 12" aria-hidden="true"><path d="M0 6h26" /><path class="end" d="M34 6 24 1v10z" /></svg><span class="sr">invested in</span>{b}</span>{/if}
        {#if !phone && !pair && wide > 1000}<span class="tip-text">{cash ? 'An arrow follows the money. A stake is not control.' : 'A solid arrow goes from who acted to who received. A dashed line goes both ways.'} The animals show the type of company, not its size.</span>{/if}
        <div class="scale"><button onclick={recenter} disabled={!moved}>Recenter</button><button aria-label="Zoom out" onclick={() => zoom(1 / 1.25)}>–</button><button aria-label="Zoom in" onclick={() => zoom(1.25)}>+</button></div>
      </div>
    {/if}
    {#if to && !pair && counts.all}<p class="lost" role="status">We have no recorded link between {name} and {atlas.byId.has(to) ? shortName(atlas.byId.get(to)) : `“${to}”`}.</p>{/if}
  </div>
  {#if pair}
    <Inspector {atlas} {evidence} {focus} {pair} {link} {group} {preview} back={main} {phone} mapped={view === 'map' && !phone} record={query.record} onclose={close} onlook={look} onunlook={unlook} onplace={place} onrecord={(e) => go({ type: link.type, from: link.from, record: recordKey(e) }, true)} onexplore={() => { opened = null; location.hash = exploreHash({ focus: pair.id }) }} />
  {/if}
</main>

<style>
  .explore { display: grid; grid-template-columns: minmax(0, 1fr); height: calc(100dvh - var(--bar)); min-height: 560px; background: var(--paper); }
  .explore.open { grid-template-columns: minmax(0, 1fr) clamp(350px, 28.5vw, 420px); }
  .explore.open > :global(.inspector) { border-left: 1px solid var(--ink); }
  .main { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: 0 40px; }
  .head { flex: none; padding-top: 20px; }
  .title { display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 0 24px; }
  .title .eyebrow { grid-column: 1 / -1; margin: 8px 0 6px; }
  h1 { font: 400 clamp(30px, 3.1vw, 44px)/1.1 var(--serif); letter-spacing: -0.015em; }
  .profile { font-weight: 600; font-size: 15px; color: var(--red); text-decoration: none; white-space: nowrap; }
  .profile:hover { text-decoration: underline; }
  .total { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0 18px; min-height: 32px; font-size: 16px; }
  .why { font-size: 14px; color: var(--muted); }
  .question { display: flex; flex-wrap: wrap; align-items: center; gap: 0 14px; font-size: 15px; }
  .question button { min-height: 40px; padding: 0; border: 0; background: none; color: var(--red); font-weight: 600; text-align: left; }
  .question button:hover { text-decoration: underline; }
  .question button b { margin-left: 4px; }
  .controls { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-top: 2px; border-bottom: 1px solid var(--rule); }
  .filters { display: flex; gap: clamp(14px, 2.4vw, 38px); }
  .filters button { min-height: 48px; margin-bottom: -1px; padding: 0; border: 0; border-bottom: 3px solid transparent; background: none; color: var(--muted); font-weight: 600; white-space: nowrap; }
  .filters button span { margin-left: 9px; font-weight: 500; }
  .filters button:hover:not(:disabled) { color: var(--ink); }
  .filters button[aria-pressed='true'] { border-color: var(--ink); color: var(--ink); }
  button:disabled { opacity: 0.45; cursor: default; }
  .which { position: relative; flex: 1; min-width: 0; max-width: 340px; }
  .which select { width: 100%; height: 44px; padding: 0 32px 0 12px; border: 1px solid var(--muted); border-radius: 4px; background: none; font-size: 16px; font-weight: 600; appearance: none; }
  .which svg { position: absolute; right: 12px; top: 18px; width: 12px; fill: none; stroke: currentColor; stroke-width: 1.8; pointer-events: none; }
  .switch { display: flex; flex: none; border: 1px solid var(--muted); border-radius: 4px; overflow: hidden; }
  .switch button { min-width: 68px; min-height: 38px; border: 0; background: none; font-size: 15px; font-weight: 600; }
  .switch button[aria-pressed='true'] { background: var(--ink); color: var(--sheet); }

  .field { position: relative; flex: 1; min-height: 0; margin: 10px 0 4px; overflow: hidden; cursor: grab; user-select: none; touch-action: pan-y; }
  .field.zoomed { touch-action: none; }
  .field.held { cursor: grabbing; }
  .stage { position: absolute; inset: 0; }
  .stage svg { position: absolute; inset: 0; overflow: visible; }
  .line { fill: none; stroke: #7d7362; stroke-width: 1.6; }
  .line.partnership, .duo .partnership { stroke-dasharray: 9 7; }
  .line:is(.rival, .legal), .duo :is(.rival, .legal) { stroke-dasharray: 2 6; }
  .line.near { stroke: var(--red); stroke-width: 2.6; }
  .line.hot { stroke: var(--red); stroke-width: 3.6; }
  .tip { fill: #7d7362; stroke: none; }
  .tip.hot { fill: var(--red); }
  .touch { fill: none; stroke: transparent; stroke-width: 24; pointer-events: stroke; cursor: pointer; }
  .beast, .centre { position: absolute; display: flex; flex-direction: column; align-items: center; padding: 0; border: 0; background: none; text-align: center; transform: translateX(-50%); }
  img { display: block; object-fit: contain; }
  .beast img { margin-bottom: 6px; }
  .beast b { font-weight: 700; line-height: 1.18; letter-spacing: -0.015em; }
  b span { display: block; white-space: nowrap; }
  .beast small { white-space: nowrap; font-size: 14px; line-height: 19px; color: var(--muted); }
  .beast.near b { text-decoration: underline; text-underline-offset: 3px; }
  .beast.hot b { color: var(--red); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
  .centre { pointer-events: none; }
  .centre b { margin-top: 4px; font-family: var(--serif); line-height: 1.1; letter-spacing: -0.01em; }
  .centre small { font: 13px/20px ui-monospace, Menlo, monospace; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
  .verb { position: absolute; padding: 0 6px; border: 0; background: var(--paper); font: 500 14px/20px 'Libre Franklin', Arial, sans-serif; color: var(--ink); white-space: nowrap; transform: translate(-50%, -50%); }
  .sentence { position: absolute; z-index: 1; padding: 3px 12px; border: 1px solid var(--red); border-radius: 4px; background: var(--sheet); color: var(--red); font-size: 15px; font-weight: 600; white-space: nowrap; pointer-events: none; transform: translate(-50%, -50%); }
  .tight .verb { padding: 0 4px; }
  .verb.beside { transform: translate(8px, -50%); background: none; }
  .verb.hot { color: var(--red); }

  .foot { display: flex; align-items: center; gap: 24px; flex: none; min-height: 52px; border-top: 1px solid var(--rule); font-size: 15px; font-weight: 600; }
  .legend { display: flex; align-items: center; gap: 10px; white-space: nowrap; }
  .legend svg { width: 34px; fill: none; stroke: currentColor; stroke-width: 1.6; }
  .legend .end { fill: currentColor; stroke: none; }
  .foot button { min-height: 44px; padding: 0; border: 0; background: none; font-weight: 600; }
  .all { display: flex; align-items: center; gap: 10px; min-height: 32px; padding: 0; border: 0; background: none; color: var(--red); font-weight: 600; white-space: nowrap; }
  .all:hover { text-decoration: underline; }
  .all svg { width: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; }
  .tip-text { font-size: 14px; font-weight: 400; color: var(--muted); }
  .scale { display: flex; margin-left: auto; }
  .scale button + button { width: 44px; font-size: 20px; }
  .scale button:first-child { padding: 0 10px; }

  .list { flex: 1; min-height: 0; overflow-y: auto; padding-top: 14px; }
  .tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
  .list input, .tools select { height: 44px; padding: 0 14px; border: 1px solid var(--muted); border-radius: 4px; background: var(--sheet); font-size: 16px; }
  .list input { width: min(340px, 100%); }
  .tools label { display: flex; align-items: center; gap: 10px; font-size: 15px; color: var(--muted); }
  .tools select { color: var(--ink); }
  .table { margin-top: 10px; }
  .tr { position: relative; display: grid; grid-template-columns: minmax(170px, 1.3fr) minmax(130px, 1fr) minmax(120px, 0.9fr) minmax(110px, 1fr) minmax(130px, 1fr); align-items: center; gap: 16px; min-height: 62px; padding: 6px 10px 6px 0; border-bottom: 1px solid var(--rule); line-height: 1.3; }
  .th { min-height: 44px; border-color: var(--ink); font-size: 14px; font-weight: 600; color: var(--muted); }
  .who { display: flex; align-items: center; gap: 14px; min-width: 0; }
  .who button { min-width: 0; padding: 0; border: 0; background: none; text-align: left; line-height: 1.3; }
  /* The whole row opens the evidence. */
  .who button::after { content: ''; position: absolute; inset: 0; }
  .who button:focus-visible { outline: none; }
  .who button:focus-visible::after { outline: 2px solid var(--ink); outline-offset: -2px; }
  .tr:not(.th):hover { background: var(--sheet); }
  .tr.hot { background: var(--sheet); box-shadow: inset 4px 0 var(--red); }
  .sum { font-weight: 700; }
  .round b { font-size: 16px; }
  .ties, .tr .see { font-size: 15px; white-space: normal; }
  i { font-style: normal; }
  .none-yet { color: var(--muted); }
  .only { display: none; }
  .list ul { margin-top: 10px; }
  .list li { border-bottom: 1px solid var(--rule); }
  .list li button { display: grid; grid-template-columns: 56px minmax(130px, 1fr) minmax(0, 1.8fr) auto; align-items: center; gap: 16px; width: 100%; min-height: 60px; padding: 6px 10px 6px 0; border: 0; background: none; text-align: left; line-height: 1.3; }
  .list li button:hover { background: var(--sheet); }
  .list li button.hot { background: var(--sheet); box-shadow: inset 4px 0 var(--red); }
  .list img { justify-self: center; }
  .list b { display: block; font-size: 17px; }
  .list small { display: block; font-size: 14px; color: var(--muted); }
  .see { font-size: 14px; font-weight: 600; color: var(--red); white-space: nowrap; }
  .nothing, .empty { padding: 24px 0; }
  .empty { max-width: 56ch; font-size: 19px; }
  .empty p + p { margin-top: 20px; }
  .empty .solid { border: 0; min-height: 44px; padding: 10px 18px; font-size: 16px; }
  .lost { position: absolute; left: 50%; bottom: 70px; padding: 10px 16px; border: 1px solid var(--ink); border-radius: 4px; background: var(--sheet); font-size: 15px; transform: translateX(-50%); }

  @media (max-width: 899px) {
    .explore { display: block; height: auto; min-height: 0; }
    .main { min-height: calc(100dvh - var(--bar)); padding: 0 20px; }
    .head { padding-top: 14px; }
    h1 { font-size: 29px; }
    .profile { margin: -8px 0; padding: 12px 0; font-size: 14px; }
    .total { gap: 0 12px; font-size: 15px; }
    .all, .question button { min-height: 44px; }
    .why { flex-basis: 100%; margin-top: -8px; }
    .controls { gap: 12px; margin-top: 10px; border: 0; }
    .switch button { min-width: 60px; min-height: 42px; }
    .field { flex: 1 0 auto; height: max(520px, calc(100dvh - var(--bar) - 260px)); }
    .foot { position: sticky; bottom: 0; justify-content: space-between; gap: 10px; background: var(--paper); font-size: 14px; }
    .scale { margin-left: 0; }
    .scale button:first-child { display: none; }
    .scale:has(button:first-child:not(:disabled)) button:first-child { display: block; }
    .list { overflow: visible; }
    .list li button { grid-template-columns: 50px minmax(0, 1fr) auto; gap: 2px 12px; }
    .list img { grid-row: 1 / 3; }
    .list .claim { grid-column: 2 / -1; font-size: 15px; color: var(--muted); }
    .list li .see { grid-column: 3; grid-row: 1; }
    /* The pair stays on top, small. Its evidence scrolls with the page. */
    .open .main { display: contents; }
    .explore.open > :global(.inspector) { border-left: 0; }
    .duo { position: sticky; z-index: 2; top: var(--bar); display: grid; grid-template-columns: auto minmax(26px, 1fr) auto 44px; align-items: center; gap: 10px; padding: 6px 8px 6px 14px; border-bottom: 1px solid var(--ink); background: var(--paper); }
    .shut { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; background: none; }
    .duo .shut svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; }
    .duo .shut path { stroke: currentColor; stroke-width: 2; }
    .tr { grid-template-columns: 44px minmax(0, 1fr) auto; gap: 2px 12px; padding: 10px 6px 10px 0; }
    .th { display: none; }
    .who { grid-column: 1 / 4; }
    .who :global(img) { width: 44px !important; }
    .round, .sum, .ties, .tr .see { grid-column: 2 / 4; font-size: 15px; }
    .round b { font-size: 15px; }
    .round small { display: inline; margin-left: 8px; }
    .round b { display: inline; }
    .only { display: inline; font-weight: 400; color: var(--muted); }
    .ties:has(.none-yet) { display: none; }
    .duo > span { display: flex; align-items: center; gap: 6px; max-width: 150px; font-size: 15px; line-height: 1.15; }
    .duo > span :global(img) { width: 48px !important; }
    .duo .on { color: var(--red); }
    .duo .between { max-width: none; color: var(--red); }
    .duo svg { width: 100%; height: 14px; }
    .duo path { fill: none; stroke: var(--red); stroke-width: 3; }
    .duo path.tip { fill: var(--red); stroke: none; }
  }
</style>
