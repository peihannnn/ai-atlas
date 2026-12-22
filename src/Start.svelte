<script module>
  // The entrance and the example play once per visit, not every time you come back.
  let met = false
</script>
<script>
  // The landing page does one job: say what this is, and let you pick a company.
  // It is laid out like a poster, the octopus looming over one very large question.
  // Pointing previews, a click holds and shows the proof, and only named links leave the page.
  // Blue always means investors and their money. A filled label is the one you chose.
  import { tick, untrack } from 'svelte'
  import { fly } from 'svelte/transition'
  import { createCreature, ease } from './lib/creature.js'
  import { ARMS, rig, single } from './lib/octopus.js'
  import { LABELS, PICKS, backersOf, proofOf, sharedBackers } from './lib/journey.js'
  import Picker from './Picker.svelte'
  // The choice lives in the address, so Back returns to it and a link can share it.
  // atlas and evidence are null until they have loaded.
  let { atlas, evidence, failed, route } = $props()
  // The outer arms have the most room, so they take the longest names.
  const ROOM = [7, 0, 1, 6, 2, 5, 3, 4]
  // Names that sit close together lean away from each other.
  const LEAN = [-50, -65, -50, -84, -16, -66, -32, -50]
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let width = $state(0), height = $state(0), diving = $state(false)
  // Phones and upright tablets stack the page. The header's tagline follows the same rule.
  const small = $derived(width < 700 || (width < 900 && innerHeight > innerWidth))
  // Once a company is chosen, a small screen makes room for its investors.
  const compact = $derived(small && pinned)
  // Only a phone needs a third line for the company's name.
  const three = $derived(small && width < 600)
  // The opening question fills the page. All eight companies share one size, set by the longest name.
  const type = document.createElement('canvas').getContext('2d')
  let ready = $state(false)
  document.fonts.load('700 100px Geist').finally(() => (ready = true))
  const sizes = $derived.by(() => {
    void ready; type.font = '700 100px Geist, sans-serif'; type.letterSpacing = '-5px'
    const names = LABELS, fit = (lead, room) => Math.min(...names.map((n) => (room / type.measureText(`${lead}${n}?`).width) * 100))
    if (small) { const most = Math.min(110, height * 0.36); return { opening: Math.min(most, ((width - 34) / type.measureText('behind AI?').width) * 100), named: Math.min(most, fit(three || compact ? '' : 'behind ', width - 34)) } }
    return { opening: Math.min(height * 0.27, ((width - 64) / type.measureText('Who is behind AI?').width) * 100), named: Math.min(height * 0.24, fit('Who is behind ', width - 64)) }
  })
  const cam = $derived.by(() => {
    if (small) { const k = Math.min(width / 1290, (height - 20) / 1000); return { k, x: width / 2 - 747 * k, y: 20 } }
    // The eyes sit just above the headline and the arm tips just below the menu.
    const eyes = height - sizes.opening * 0.9 - 172, k = Math.max(0.34, (eyes - 78) / 575)
    return { k, x: width / 2 - 747 * k, y: eyes - 640 * k }
  })
  // On a wide screen the arms open out to fill it. Near the body they stay as they were.
  const reach = $derived(small ? 1 : Math.round(Math.max(1, Math.min(1.75, (width / 2 - 112) / (cam.k * 590))) * 20) / 20)
  const shape = $derived(reach === 1 ? single : rig(ARMS.map((a) => ({ ...a, p: a.p.map(([x, y]) => { const t = Math.min(1, Math.max(0, (Math.abs(x - 747) - 110) / 480)); return [747 + (x - 747) * (1 + (reach - 1) * t * (2 - t)), y] }) })), 0.6))
  const tip = $derived(shape.rest.map((line) => line.reduce((b, p, k) => (p.y < line[b].y ? k : b), 0)))

  // One company is held at a time, and the other arms then belong to its investors.
  // peek is the investor pointed at, chosen the one clicked. The same goes for hint and
  // common, the investors named in the opening line.
  let held = $state(null), pinned = $state(false), peek = $state(null), chosen = $state(null), hint = $state(null), backer = $state(null)
  const company = $derived(held === null ? null : PICKS[held]), who = $derived(LABELS[held] ?? 'AI')
  const backers = $derived(company && atlas ? backersOf(atlas, company) : []), seven = $derived(backers.filter((b) => b.name.length < 21).slice(0, 7))
  // Where to find the investors who have no arm.
  const all = $derived(backers.length > seven.length ? '/investors' : '')
  const seats = $derived.by(() => {
    const free = ROOM.filter((arm) => arm !== held), out = Array(8).fill(null)
    seven.toSorted((a, b) => b.name.length - a.name.length).forEach((b, i) => (out[free[i]] = b))
    return out
  })
  const investor = $derived(backers.find((b) => b.id === (peek ?? chosen)) ?? null), proof = $derived(investor && evidence && proofOf(evidence, investor.link))
  const spot = $derived.by(() => { const arm = investor ? seats.indexOf(investor) : -1; return arm < 0 ? null : arm })
  const shared = $derived(hint ?? backer)
  const common = $derived(atlas ? sharedBackers(atlas) : []), NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']
  const listed = (names) => new Intl.ListFormat('en-GB').format(names)

  const address = $derived(pinned ? `#/who/${company}${chosen ? `/${chosen}` : ''}` : backer ? `#/backs/${backer.id}` : '#/')
  // Each company is a step Back can undo. Its investors share that step.
  function save(sameStep) { if ((location.hash || '#/') === address) return; if (sameStep) location.replace(address); else location.hash = address }
  $effect(() => {
    const [kind, id, from] = route
    if (kind === 'backs' && !atlas) return
    void atlas
    untrack(() => {
      if ((location.hash || '#/') === address) return
      const arm = kind === 'who' ? PICKS.indexOf(id) : -1
      stop(); peek = hint = chosen = null; under = null
      backer = (kind === 'backs' && common.find((b) => b.id === id)) || null
      pinned = arm >= 0; held = pinned ? arm : null
      if (pinned || backer) intro = false
      if (backers.some((b) => b.id === from)) chosen = from
    })
  })

  // Left alone, the page answers once, to show how it works. Then it waits for you.
  let intro = $state(!met)
  $effect(() => {
    if (still || !intro || !atlas) return
    let timer = setTimeout(() => { held = 4; timer = setTimeout(() => { held = null; intro = false }, 6000) }, 4200)
    return () => clearTimeout(timer)
  })
  let wait = 0, under
  const stop = () => clearTimeout(wait), later = (ms, then) => { stop(); wait = setTimeout(then, ms) }
  $effect(() => stop)
  function preview(arm) { held = arm; peek = null }
  // Crossing open water on the way to another arm does not let go.
  function drift() { intro = false; peek = under = null; stop(); if (!pinned) later(1400, () => (held = null)) }
  function rest() { stop(); intro = false; under = 'text' }
  function point(arm, sure) {
    intro = false
    if (arm === null) { if (under !== null) drift(); return }
    // Passing over an arm is not choosing it. Coming to rest on it is.
    if (held === null) { under = arm; if (sure) { stop(); preview(arm) } else later(80, () => preview(arm)); return }
    if (under === arm) return
    stop(); under = arm
    peek = arm === held ? null : (seats[arm]?.id ?? null)
  }
  function pinCompany(arm) {
    stop(); intro = false
    // Coming from an investor's five companies, that investor's proof opens at once.
    const from = backer?.id
    held = arm; pinned = true; peek = hint = backer = null
    chosen = !small && backers.some((b) => b.id === from) ? from : null
    save()
  }
  function pinInvestor(id) { const was = pinned; stop(); pinned = true; peek = null; chosen = id; save(was) }
  function clear(byKey) {
    const arm = held
    stop(); intro = pinned = false; held = peek = chosen = hint = backer = null; under = null
    save()
    if (byKey) tick().then(() => (tags[arm] ?? page.querySelector('.backer'))?.focus())
  }
  // With a keyboard, focus follows to whatever took the place of the button just used.
  const follow = (e, to) => { if (!e.detail) tick().then(() => page.querySelector(to)?.focus()) }
  function choose(e, arm) {
    pinCompany(arm)
    if (small) { scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); follow(e, '.investors h2') }
  }

  const tags = []
  const back = met, born = performance.now() - (back ? 5000 : 0), names = [], boxes = []
  met = true
  let mouse = null, dive = null, startle = -1e9, creature = null, over = $state(), here = $state(), page = $state(), can = $state(false)
  function go(e, to, arm = null) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    if (dive) return
    if (still || small || arm === null) { location.hash = `#/company/${to}`; return }
    diving = true; dive = { at: performance.now(), arm, to }
  }
  // Measured from the tank, which on a phone is only part of the page.
  const local = (e) => { const b = over.getBoundingClientRect(); return { x: (e.clientX - b.left - cam.x) / cam.k, y: (e.clientY - b.top - cam.y) / cam.k } }
  function move(e) {
    if (e.pointerType !== 'mouse' || dive || !over) return
    mouse = local(e)
    const label = e.target.closest('[data-arm]'), arm = label ? +label.dataset.arm : (creature?.armAt(mouse.x, mouse.y)?.arm ?? null)
    if (e.target.closest('.begin')) return rest()
    can = arm !== null && (held === null || arm === held || !!seats[arm])
    point(arm, !!label)
  }
  function click(e) {
    if (e.target.closest('a, button, input, .begin') || (small && !e.target.closest('.tank')) || !over) return
    const p = local(e), arm = creature?.armAt(p.x, p.y)?.arm ?? null
    // Phones have no room for investors on the arms, so there an arm is always its own company.
    if (arm !== null) { if (held === null || arm === held || small) pinCompany(arm); else if (seats[arm]) pinInvestor(seats[arm].id) }
    else if (Math.abs(p.x - 745) < 170 && p.y > 560 && p.y < 990) startle = performance.now()
    else clear()
  }
  const glow = document.createElement('canvas')
  { glow.width = glow.height = 64; const g = glow.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.16, 'rgb(169 192 255 / 0.95)'); r.addColorStop(0.45, 'rgb(142 172 255 / 0.32)'); r.addColorStop(1, 'rgb(142 172 255 / 0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64) }
  // The money: light runs down each investor's arm and up into the company they backed.
  let since = 0, last = ''
  function money(now, view, lines, a) {
    const g = over?.getContext('2d'), ratio = Math.min(2, devicePixelRatio || 1), W = Math.round(width * ratio), H = Math.round(height * ratio)
    if (!g) return
    if (over.width !== W || over.height !== H) { over.width = W; over.height = H }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H)
    const key = `${a} ${shared?.id}`
    if (key !== last) { last = key; since = now }
    if (a === null && !shared) return
    g.setTransform(ratio, 0, 0, ratio, 0, 0); g.globalCompositeOperation = 'lighter'
    const dot = (p, r, light) => { g.globalAlpha = light; r *= Math.max(view.k, compact ? 0.2 : 0.4); g.drawImage(glow, view.x + p.x * view.k - r, view.y + p.y * view.k - r, r * 2, r * 2) }
    const age = still ? 9 : (now - since) / 1000, time = still ? 0.4 : age * 0.5
    const rise = (arm, flood) => {
      const line = lines[arm]
      for (let k = 0; k < 14; k++) { const f = (time * 1.15 + k / 14) % 1; if (f < flood) dot(line[Math.floor(f * tip[arm])], 34, 0.85 * flood) }
      dot(line[tip[arm]], 120 + Math.sin(now / 240) * 10, 0.55 * flood)
    }
    if (a === null) { for (const arm of shared.arms) rise(arm, Math.min(1, age / 0.7)); return }
    seats.forEach((seat, i) => {
      if (!seat || (spot !== null && spot !== i)) return
      const pace = 0.8 + ((i * 37) % 11) / 22
      for (let k = 0; k < 5; k++) {
        const t = time * pace - k / 5 - (((i * 53 + k * 29) % 17) / 17) * 0.13
        if (t < 0) continue
        const f = t % 1, line = lines[i], head = (1 - f) * tip[i]
        for (let q = 0; q < 9; q++) dot(line[Math.min(tip[i], Math.floor(head + q * 2.4))], 25 - q * 2.3, Math.min(1, f * 7) * 0.85 * (1 - q / 9) ** 1.5)
      }
    })
    rise(a, Math.max(0, Math.min(1, (age - 1.6) / 0.7)))
  }
  // How close the pointer is to a name: 0 from 150 pixels away, 1 from 30.
  function closeness(box) {
    if (!mouse || !box) return 0
    const x = cam.x + mouse.x * cam.k, y = cam.y + mouse.y * cam.k
    return Math.max(0, Math.min(1, (150 - Math.hypot(Math.max(box.x - x, 0, x - box.x - box.w), Math.max(box.y - y, 0, y - box.y - box.h))) / 120))
  }
  function draw(canvas) {
    const it = creature = createCreature(canvas, shape, still)
    if (!it) return
    let frame = 0
    frame = requestAnimationFrame(function paint(now) {
      frame = requestAnimationFrame(paint)
      untrack(() => {
        const a = held, tone = (i) => (a === null ? (shared.arms.includes(i) ? 1 : 0.2) : i === a || i === spot ? 1 : !seats[i] ? 0.2 : spot === null ? 0.5 : 0.3)
        const lines = it.move(now, { mouse, held: a, also: spot, tones: a === null && !shared ? null : shape.arms.map((_, i) => tone(i)), near: small ? null : shape.arms.map((_, i) => closeness(boxes[i])), born: born + 700, startle })
        let view = cam
        if (dive) { const p = lines[dive.arm][tip[dive.arm]], t = Math.min(1, (now - dive.at) / 700), k = cam.k * (1 + 4.5 * t ** 3), hold = t * t * (3 - 2 * t); view = { k, x: (cam.x + p.x * cam.k) * (1 - hold) + (width / 2) * hold - p.x * k, y: (cam.y + p.y * cam.k) * (1 - hold) + (height / 2) * hold - p.y * k } }
        it.draw(now, width, height, view, a === null ? mouse : lines[spot ?? a][tip[spot ?? a]], { body: ease((now - born - 900) / 1800), lids: 1 - ease((now - born - 250) / 500) })
        money(now, view, lines, a)
        for (const list of [tags, names]) list.forEach((el, i) => {
          if (!el) return
          const p = lines[i][tip[i]], w = el.offsetWidth, h = el.offsetHeight, half = w / 2 + 10
          const x = Math.max(half, Math.min(width - half, cam.x + p.x * cam.k)), top = cam.y + (p.y - p.r) * cam.k - 6, y = top < 32 && !small ? 32 : top
          boxes[i] = { x: x + (w * LEAN[i]) / 100, y: y - h, w, h }
          el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${LEAN[i]}%,-100%)`
          el.style.opacity = Math.min(1, Math.max(0, (p.r / p.full) * 1.6 - 0.6)).toFixed(2)
        })
        if (here && a !== null) { const p = lines[a][tip[a]], half = here.offsetWidth / 2 + 6; here.style.transform = `translate(${Math.max(half, Math.min(width - half, cam.x + p.x * cam.k)).toFixed(1)}px,${(cam.y + (p.y - p.r) * cam.k - 4).toFixed(1)}px) translate(-50%,-100%)` }
        if (dive && now - dive.at > 700) location.hash = `#/company/${dive.to}`
      })
    })
    return () => { cancelAnimationFrame(frame); it.end(); }
  }
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && (pinned || backer) && !e.target.closest?.('input')) clear(true) }} />

{#snippet quote()}<p class="proof">{#if proof.quote}“{proof.quote}”{:else}<b>{investor.name} invested in {who}.</b> {proof.note}.{/if}</p>{/snippet}
{#snippet sources()}<span class="source">{proof.reported ? 'Press report' : 'Source'}: {#each proof.sources as s, i (s.url)}{i ? ', citing ' : ''}<a href={s.url} target="_blank" rel="noreferrer">{s.text}</a>{/each}</span>{/snippet}
{#snippet waiting()}<p class="proof">{failed ? 'The source could not be loaded. Check your connection and reload the page.' : 'Loading the source…'}</p>{/snippet}
{#snippet find()}{#if atlas}<Picker {atlas} label="Find a company" placeholder="Search {atlas.companies.length} companies" onpick={(id) => (location.hash = `#/company/${id}`)} />{/if}{/snippet}
{#snippet over_again()}{#if pinned || backer}<button class="again" onclick={(e) => clear(!e.detail)}>Start over</button>{/if}{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<main bind:this={page} class={['landing', small && 'stack', compact && 'compact', back && 'returning', diving && 'leaving', can && 'can']} onpointermove={move} onpointerleave={(e) => { mouse = null; if (e.pointerType === 'mouse' && !dive) drift() }} onclick={click} onfocusin={() => { if (intro) drift() }}>
  <div class="tank" bind:clientWidth={width} bind:clientHeight={height}>{#if width}{#key shape}<canvas bind:this={over} class="money" aria-hidden="true"></canvas><canvas {@attach draw} aria-hidden="true"></canvas>{/key}{/if}{#if small && company}<b class="here" bind:this={here} aria-hidden="true">{who}</b>{/if}</div>
  <section class="say">
    {#if small && !compact}<p class="what">A sourced map of who funds AI</p>{/if}
    <h1 class={[company && 'asking']} aria-label="Who is behind {who}?" style:font-size="{company ? sizes.named : sizes.opening}px" style:min-height={compact ? `${sizes.named * 1.5}px` : small ? `${three ? sizes.named * 2.7 : Math.max(sizes.named, sizes.opening) * 1.8}px` : null}>{#if compact}<span class="lead">Who is behind</span>{:else if small}<span>Who is</span>{#if company && three}<span>behind</span>{/if}{/if}<span>{small ? (compact || (company && three) ? '' : 'behind ') : 'Who is behind '}{#key who}<b in:fly={{ y: still ? 0 : 36, duration: still ? 0 : 450 }}>{who}?</b>{/key}</span></h1>
    <div class="begin">
      {#key `${!atlas} ${held} ${small ? '' : investor?.id} ${backer?.id}`}<div class="text" in:fly={{ y: still ? 0 : 8, duration: still ? 0 : 250 }}>
        {#if !atlas}
          <p>{failed ? 'The company data could not be loaded. Check your connection and reload the page.' : 'Loading the investors…'}</p>
        {:else if investor && !small}
          {#if proof}{@render quote()}{:else}{@render waiting()}{/if}
          <div class="more">{#if proof}{@render sources()}{/if}<a href="#/company/{investor.id}" onclick={(e) => go(e, investor.id, spot)}>Open {investor.name}</a>{@render over_again()}</div>
        {:else if company}
          <p><strong>{backers.length} investors on record.</strong> A stake is not control.{small ? '' : ' Choose one to see the proof.'}</p>
          <div class="more"><a href="#/company/{company}{all}" onclick={(e) => go(e, company + all, held)}>{all ? `See all ${backers.length}` : `Open ${who}`}</a>{@render over_again()}</div>
        {:else if backer}
          <p><b class="money-name">{backer.name}</b> invested in {listed(backer.arms.map((arm) => LABELS[arm]))}.</p>
          <div class="more"><span>Choose one to see the proof.</span><a href="#/company/{backer.id}">Open {backer.name}</a>{@render over_again()}</div>
        {:else}
          <p>{#each common as b, i (b.id)}{i ? (i === common.length - 1 ? ' and ' : ', ') : ''}<button class="backer" onpointerenter={(e) => { if (e.pointerType === 'mouse') hint = b }} onpointerleave={() => (hint = null)} onfocus={() => (hint = b)} onblur={() => (hint = null)} onclick={(e) => { stop(); intro = false; hint = null; backer = b; save(); follow(e, '.more a') }}>{b.name}</button>{/each} {common.length > 1 ? 'each ' : ''}invested in {NUMBER[common[0].arms.length]} of these eight AI companies.</p>
          <div class="more"><span>Choose an arm to see who is behind it.</span></div>
        {/if}
      </div>{/key}
      {#if !compact}{@render find()}{/if}</div>
  </section>
  {#if small && pinned}
    <section class="investors">
      <h2 tabindex="-1">Who invested in {who}</h2>
      <ul>{#each seven as b (b.id)}<li>
        <button aria-expanded={chosen === b.id} onclick={() => (chosen === b.id ? ((chosen = null), save(true)) : pinInvestor(b.id))}>{b.name}<svg viewBox="0 0 12 12" width="12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" /></svg></button>
        {#if chosen === b.id}<div class="answer" in:fly={{ y: still ? 0 : -6, duration: still ? 0 : 200 }}>{#if proof}{@render quote()}{@render sources()}{:else}{@render waiting()}{/if}<a class="open" href="#/company/{b.id}">Open {b.name}</a></div>{/if}
      </li>{/each}</ul>
      <button class="back" onclick={(e) => { clear(!e.detail); scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }) }}>Back to all eight companies</button>
      {@render find()}
    </section>
  {:else}
    <nav class="picks" aria-label="Well-known companies" style:--name={!small && cam.k < 0.6 ? '16px' : '20px'}>
      {#each PICKS as id, i (id)}<button bind:this={tags[i]} data-arm={i} aria-pressed={pinned && held === i} class={['name', held === i && 'lit', company && held !== i && 'gone', !company && shared && !shared.arms.includes(i) && 'dim']} onclick={(e) => choose(e, i)}>{LABELS[i]}</button>{/each}
    </nav>
  {/if}
  {#if company && !small}<nav class="backers" aria-label="Investors in {who}" style:--name={cam.k < 0.6 ? '14px' : '19px'}>{#each seats as seat, i (who + i)}{#if seat}<button bind:this={names[i]} data-arm={i} tabindex={pinned ? 0 : -1} aria-pressed={chosen === seat.id} class={[spot === i && 'lit']} onclick={() => pinInvestor(seat.id)}><em in:fly={{ y: still ? 0 : 10, duration: still ? 0 : 350, delay: still ? 0 : 150 + i * 70 }}>{seat.name}</em></button>{/if}{/each}</nav>{/if}
  <p class="heard" role="status">{!pinned ? '' : investor && chosen && proof ? `${investor.name}: ${proof.quote ?? proof.note}` : `${who}: ${backers.length} investors on record.`}</p>
</main>

<style>
  .landing { position: relative; height: calc(100dvh - var(--bar)); min-height: 520px; overflow: hidden; }
  .tank, canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  /* The body sinks into the dark behind the question. */
  .landing:not(.stack) .tank::after { content: ''; position: absolute; inset: auto 0 0; height: 38%; background: linear-gradient(transparent, rgb(14 14 13 / 0.88) 46%, var(--paper) 78%); pointer-events: none; }
  .money { z-index: 4; pointer-events: none; }
  button { border: 0; background: none; text-align: left; }
  .can { cursor: pointer; }
  .backers button { position: absolute; left: 0; top: 0; z-index: 5; padding: 4px 8px 5px; font-size: var(--name, 19px); line-height: 1.2; white-space: nowrap; }
  .backers .lit { background: var(--money); }
  .backers .lit em { color: var(--paper); text-shadow: none; }
  .backers em { display: block; font-style: normal; font-weight: 600; letter-spacing: -0.015em; color: var(--money); text-shadow: 0 0 6px var(--paper), 0 0 3px var(--paper); }
  .name.gone { visibility: hidden; }
  .name.dim { opacity: 0.25 !important; }
  .here { position: absolute; left: 0; top: 0; z-index: 5; padding: 1px 6px 2px; background: var(--ink); color: var(--paper); font-size: 14px; font-weight: 650; line-height: 1.2; white-space: nowrap; }
  .say { position: absolute; z-index: 2; inset: auto 32px 28px; pointer-events: none; transition: opacity 0.2s; }
  .say :global(.picker) { pointer-events: auto; }
  h1 { font-weight: 700; line-height: 0.95; letter-spacing: -0.05em; white-space: nowrap; }
  h1 b { display: inline-block; font-weight: inherit; }
  strong { margin-right: 0.35em; font-size: 1.45em; font-weight: 650; letter-spacing: -0.025em; color: var(--money); }
  /* The company named stands out from the words that never change. */
  h1.asking { color: #8f8a7e; }
  h1.asking b { color: var(--ink); }
  .begin { display: flex; align-items: center; justify-content: space-between; gap: 48px; height: 84px; margin-top: 22px; }
  .text { min-width: 0; pointer-events: auto; }
  .text p { font-size: 20px; line-height: 1.4; text-wrap: balance; }
  .text .proof { font-size: 17px; line-height: 1.35; text-wrap: pretty; }
  .backer { padding: 0; font-weight: 650; color: var(--money); text-decoration: underline; text-decoration-color: rgb(169 192 255 / 0.45); text-underline-offset: 4px; }
  .backer:hover { text-decoration-color: currentColor; }
  .money-name { font-weight: 650; color: var(--money); }
  .more { display: flex; gap: 6px 22px; margin-top: 7px; font-size: 15px; line-height: 21px; color: var(--muted); white-space: nowrap; }
  .more > a, .open { color: var(--ink); }
  .source { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--muted); }
  .more a:hover, .source a:hover, .open:hover { color: var(--ink); text-decoration-color: currentColor; }
  .again { padding: 0; color: var(--muted); }
  .again:hover { color: var(--ink); }
  .heard { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .begin :global(.picker) { flex: none; width: 360px; }
  .begin :global(.picker input) { height: 54px; font-size: 17px; border-color: var(--muted); }
  @media (max-width: 1240px) { .begin { gap: 32px; } .begin :global(.picker) { width: 250px; } .text p { font-size: 18px; } .text .proof { font-size: 15px; } .more { gap: 6px 16px; } }
  .begin :global(.picker ul) { top: auto; bottom: calc(100% + 6px); }
  .name { position: absolute; left: 0; top: 0; z-index: 5; padding: 4px 8px 5px; font-size: var(--name); font-weight: 650; line-height: 1.2; letter-spacing: -0.015em; white-space: nowrap; }
  .name.lit { background: var(--ink); color: var(--paper); }
  .leaving :is(.say, .picks, .backers) { opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    .stack .tank { transition: height 0.45s cubic-bezier(0.2, 0.7, 0.2, 1); }
    h1 { transition: font-size 0.45s cubic-bezier(0.2, 0.7, 0.2, 1), color 0.45s; }
    .landing:not(.stack):not(.returning) .say { animation: rise 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) backwards; }
    @keyframes rise { from { opacity: 0; transform: translateY(60px); } }
  }

  /* Small screens: the octopus, the question, then the names as a list. */
  .stack { height: auto; min-height: 0; overflow: visible; }
  .stack .tank { position: relative; inset: auto; height: min(78vw, 60dvh); margin-top: 10px; }
  @media (max-height: 500px) { .stack .tank { height: 46dvh; } }
  .stack .say { position: relative; inset: auto; padding: 10px 16px 18px; }
  .stack h1 { display: flex; flex-direction: column; justify-content: flex-end; white-space: normal; line-height: 0.9; }
  .stack .begin { display: block; height: auto; margin-top: 18px; }
  .what { margin-bottom: 10px; font-size: 15px; color: var(--muted); }
  .stack .text { min-height: 108px; margin-bottom: 8px; }
  .stack .text p { font-size: 18px; }
  .stack .more { flex-wrap: wrap; margin-top: 2px; font-size: 15px; }
  .stack strong { display: block; margin: 0; }
  .stack .more > * { padding: 12px 0; }
  .investors { padding: 6px 16px 32px; }
  .investors h2 { padding-bottom: 12px; font-size: 20px; outline: none; }
  .investors li { border-top: 1px solid var(--rule); }
  .investors li > button { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 50px; padding: 0; font-size: 18px; font-weight: 600; color: var(--money); }
  .investors svg { color: var(--muted); transition: transform 0.2s; }
  .investors [aria-expanded='true'] svg { transform: rotate(180deg); }
  .answer { padding: 0 0 12px; }
  .answer .proof { font-size: 16px; line-height: 1.45; }
  .answer .source { display: block; margin-top: 8px; font-size: 14px; white-space: normal; }
  .open { display: inline-block; padding: 12px 0; font-size: 15px; }
  .back { width: 100%; min-height: 50px; margin-top: 4px; padding: 0; border-top: 1px solid var(--rule); font-size: 15px; color: var(--muted); }
  /* A company is chosen: a smaller octopus and a tighter question, so the answer is on the first screen. */
  .compact .tank { height: min(48vw, 25dvh); }
  .compact .say { padding: 4px 16px 6px; }
  .compact .lead { font-size: 0.4em; line-height: 1.25; letter-spacing: -0.03em; }
  .compact .begin { margin-top: 10px; }
  .compact .text { min-height: 0; margin: 0; }
  .compact .text p { font-size: 16px; text-wrap: wrap; }
  .compact strong { display: inline; margin-right: 0.3em; font-size: 1em; letter-spacing: 0; }
  .compact .investors { padding-top: 0; }
  .compact .investors h2 { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); }
  .stack :global(.picker) { width: auto; }
  .stack .picks { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; padding: 0 16px 28px; }
  .stack .name { position: static; padding: 13px 0; border-top: 1px solid var(--rule); font-size: 18px; transform: none !important; opacity: 1 !important; }
  .stack .name.gone { visibility: visible; }
  .stack .name.lit { background: none; text-decoration: underline; text-underline-offset: 5px; }
</style>
