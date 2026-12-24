<script>
  import { tick } from 'svelte'
  import { buildAtlas } from './lib/atlas.js'
  import About from './About.svelte'
  import Company from './Company.svelte'
  import Compare from './Compare.svelte'
  import Explore from './Explore.svelte'
  import Sea from './Sea.svelte'
  import Logo from './Logo.svelte'
  import Start from './Start.svelte'
  import { LABELS, PICKS } from './lib/journey.js'
  import Picker from './Picker.svelte'
  import { FILTERS, parseHash } from './lib/explore.js'
  import { shortName } from './lib/world.js'
  let { loading } = $props()
  let atlas = $state.raw(null), evidence = $state.raw(null), failed = $state(false)
  const fail = (error) => { console.error(error); failed = true }
  // svelte-ignore state_referenced_locally
  { loading.data.then((data) => (atlas = buildAtlas(data))).catch(fail); loading.evidence.then((list) => (evidence = list)).catch(fail) }
  let hash = $state(location.hash)
  // Addresses of pages that have since been folded into the company page or Explore.
  const MOVED = { octopus: 'company', network: 'sea', path: 'sea', money: 'sea', ask: 'sea', stats: 'sea', arms: 'sea', category: 'sea', connect: 'sea' }
  const address = $derived(parseHash(hash))
  const route = $derived.by(() => { const [first, ...rest] = address.parts, now = MOVED[first]; return now ? [now, ...(['octopus', 'network', 'path'].includes(first) ? rest : [])] : [first, ...rest] })
  // #/compare on its own opens the pair with the most to see.
  const pair = $derived(route[0] === 'compare' ? [route[1] || 'openai', route[2] || (route[1] === 'anthropic' ? 'openai' : 'anthropic')] : null)
  const lost = $derived(pair ? pair.find((id) => atlas && !atlas.byId.has(id)) : route[1])
  const company = $derived(atlas?.byId.get(route[1]) ?? null)
  // Only the landing page can be drawn before all the data is here.
  const landing = $derived(['', 'who', 'backs'].includes(route[0]))
  const unknown = $derived(!!atlas && ((!!pair && !!lost) || (route[0] === 'company' && !company) || (route[0] === 'sea' && !!route[1] && !company && route[1] !== 'most' && !route[1].startsWith('who-'))))
  const page = $derived(landing ? 'home' : !atlas || (!evidence && route[0] !== 'about' && !pair) ? 'wait' : unknown ? 'missing' : route[0] === 'company' && company ? 'company' : ['about', 'sea', 'compare'].includes(route[0]) ? route[0] : 'home')
  // The quiz and the categories have their own page. Everything else under #/sea is the map.
  const map = $derived(page === 'sea' && route[1] !== 'most' && !route[1]?.startsWith('who-'))
  // Searching from a profile opens a profile. From anywhere else it opens the map.
  const open = (id) => { sheet?.close(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); location.hash = `#/${page === 'company' ? 'company' : 'sea'}/${id}` }
  let wide = $state(innerWidth), sheet = $state(), menu = $state(), searching = $state(false)
  const phone = $derived(wide < 760), mac = /Mac|iP/.test(navigator.platform)
  async function find() { menu?.hidePopover(); if (phone) { searching = true; sheet.showModal() } await tick(); document.querySelector(phone ? 'dialog .picker input' : 'header .picker input')?.focus() }
  function key(e) { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && atlas) { e.preventDefault(); find() } }
  const title = $derived(page === 'company' ? `${company.name} | AI Atlas` : page === 'wait' ? 'AI Atlas' : page === 'home' ? (route[0] === 'who' && PICKS.includes(route[1]) ? `Who is behind ${LABELS[PICKS.indexOf(route[1])]}? | AI Atlas` : 'AI Atlas: who is behind the AI companies?') : page === 'about' ? 'About | AI Atlas' : page === 'compare' ? `Who invested in both ${pair.map((id) => shortName(atlas.byId.get(id))).join(' and ')}? | AI Atlas` : page === 'missing' ? 'Not found | AI Atlas' : `${route[1] === 'most' ? 'Who backs the most AI companies?' : map ? (FILTERS.find((f) => f.id === address.query.filter) ?? FILTERS[0]).ask(company ? shortName(company) : 'OpenAI') : 'Browse industries'} | AI Atlas`)
  // Choosing something on a page keeps your place. A new page or company starts at the top.
  function moved() { const place = () => `${page} ${pair ? '' : company?.id}`, was = place(); hash = location.hash; menu?.hidePopover(); if (place() !== was) tick().then(() => scrollTo(0, 0)) }
</script>

<svelte:head><title>{title}</title></svelte:head>
<svelte:window onhashchange={moved} onkeydown={key} bind:innerWidth={wide} />

{#snippet lens()}<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="m13 13 5 5" /></svg>{/snippet}
<header>
  <a class="brand" href="#/"><Logo /><span>AI Atlas</span></a>
  <nav aria-label="Main">
    {#if !phone}{#each [['compare', 'Compare'], ['sea', 'Explore'], ['about', 'About']] as [p, label] (p)}<a href="#/{p}" aria-current={page === p ? 'page' : undefined}>{label}</a>{/each}{/if}
  </nav>
  {#if phone}<button class="icon" aria-label="Find a company or investor" disabled={!atlas} onclick={find}>{@render lens()}</button>
  {:else}<div class="find">{@render lens()}{#if atlas}<Picker {atlas} label="Find a company or investor" placeholder="Find a company or investor" onpick={open} />{/if}<kbd aria-hidden="true">{mac ? '⌘ K' : 'Ctrl K'}</kbd></div>{/if}
  <button class="icon" popovertarget="menu" aria-label="More"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5h16M2 10h16M2 15h16" /></svg></button>
</header>
<nav id="menu" popover="auto" aria-label="More" bind:this={menu}>
  {#if phone}<a href="#/compare">Compare</a><a href="#/sea">Explore</a><a href="#/about">About</a>{/if}
  <a href="#/sea/who-model-labs">Browse industries</a><a href="#/sea/most">Who backs the most companies?</a>
</nav>
<dialog bind:this={sheet} aria-label="Find a company or investor" onclose={() => (searching = false)}>
  {#if searching}<div class="seek"><div class="find">{@render lens()}<Picker {atlas} label="Find a company or investor" placeholder="Company or investor" onpick={open} /></div><button class="cancel" onclick={() => sheet.close()}>Cancel</button></div>{/if}
</dialog>
{#if page === 'wait'}<p class="loading" role="status">{failed ? 'The company data could not be loaded. Check your connection and reload the page.' : 'Loading the company data…'}</p>
{:else if page === 'home'}<Start {atlas} {evidence} {failed} {route} />
{:else if page === 'company'}{#key company.id}<Company {atlas} {company} {evidence} chosen={route[2]} part={route[3]} />{/key}
{:else if map}<Explore {atlas} {evidence} id={route[1]} to={route[2]} query={address.query} onsearch={find} />
{:else if page === 'sea'}<Sea {atlas} id={route[1]} />
{:else if page === 'compare'}<Compare {atlas} {evidence} {failed} left={pair[0]} right={pair[1]} investor={address.query.investor} view={address.query.group} records={[address.query.leftRecord, address.query.rightRecord]} />
{:else if page === 'missing'}<main class="page"><h1>We don't have that one</h1><p class="intro">No company or investor here has the address “{lost}”. Search for it above, or <a href="#/sea">explore the map</a>.</p></main>
{:else}<About stats={atlas.stats} />{/if}
