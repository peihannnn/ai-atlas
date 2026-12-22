<script>
  import { tick } from 'svelte'
  import { buildAtlas } from './lib/atlas.js'
  import { STORIES } from './lib/stories.js'
  import About from './About.svelte'
  import Home from './Home.svelte'
  import Logo from './Logo.svelte'
  import MapPage from './MapPage.svelte'
  import Octopus from './Octopus.svelte'
  import Reach from './Reach.svelte'
  import Journey from './Journey.svelte'
  import Start from './Start.svelte'
  import World from './World.svelte'
  import { LABELS, PICKS } from './lib/journey.js'
  import { CATEGORIES } from './lib/world.js'
  import Picker from './Picker.svelte'
  import Stats from './Stats.svelte'
  let { loading } = $props()
  let atlas = $state.raw(null), evidence = $state.raw(null), failed = $state(false)
  const fail = (error) => { console.error(error); failed = true }
  // svelte-ignore state_referenced_locally
  { loading.data.then((data) => (atlas = buildAtlas(data))).catch(fail); loading.evidence.then((list) => (evidence = list)).catch(fail) }
  let hash = $state(location.hash)
  const route = $derived(hash.replace(/^#\/?/, '').split('/'))
  const company = $derived(atlas?.byId.get(route[1]) ?? null)
  const pair = $derived(route[0] === 'path' && company && atlas.byId.has(route[2]) ? [route[1], route[2]] : null)
  // Only the landing page can be drawn before all the data is here.
  const landing = $derived(['', 'who', 'backs'].includes(route[0]))
  const page = $derived(landing ? 'home' : !atlas || !evidence ? 'wait' : route[0] === 'company' && company ? 'company' : pair || route[0] === 'network' ? 'network' : ['money', 'ask'].includes(route[0]) ? 'money' : ['stats', 'about'].includes(route[0]) ? route[0] : route[0] === 'octopus' && company ? 'octopus' : ['arms', 'category'].includes(route[0]) ? 'world' : route[0] === 'connect' ? 'connect' : 'home')
  const category = $derived(route[0] === 'category' ? CATEGORIES.findIndex((c) => c.slug === route[1]) : -1)
  const storyId = $derived(route[0] === 'ask' && STORIES.some((s) => s.id === route[1]) ? route[1] : 'map')
  const open = (id) => (location.hash = `#/company/${id}`)
  const title = $derived(page === 'company' ? `${company.name} | AI Atlas` : page === 'wait' ? 'AI Atlas' : page === 'home' ? (route[0] === 'who' && PICKS.includes(route[1]) ? `Who is behind ${LABELS[PICKS.indexOf(route[1])]}? | AI Atlas` : 'AI Atlas: who is behind the AI companies?') : page === 'world' ? (category < 0 ? 'Eight arms | AI Atlas' : `${CATEGORIES[category].name} | AI Atlas`) : page === 'octopus' ? `${company.name} as an octopus | AI Atlas` : page === 'money' ? 'Money map | AI Atlas' : `${page[0].toUpperCase()}${page.slice(1)} | AI Atlas`)
</script>

<svelte:head><title>{title}</title></svelte:head>
<svelte:window onhashchange={() => { const was = page; hash = location.hash; if (page !== was || !['money', 'home'].includes(page)) tick().then(() => scrollTo(0, 0)) }} />

<header class={[page === 'money' && 'inset']}>
  <a class="brand" href="#/"><Logo /><span>AI Atlas</span></a>{#if page === 'home'}<p class="tagline">A sourced map of who funds AI</p>{/if}
  {#if page !== 'home' && page !== 'wait'}<Picker {atlas} label="Find a company" placeholder="Search a company" onpick={open} />{/if}
  <nav class={[page === 'home' && 'alone']}>{#each [['network', 'Map'], ['about', 'About']] as [p, label]}<a href="#/{p}" aria-current={page === p ? 'page' : undefined}>{label}</a>{/each}</nav>
</header>
{#if page === 'wait'}<p class="loading" role="status">{failed ? 'The company data could not be loaded. Check your connection and reload the page.' : 'Loading the company data…'}</p>
{:else if page === 'money'}<Home {atlas} {evidence} {storyId} />
{:else if page === 'home'}<Start {atlas} {evidence} {failed} {route} />
{:else if page === 'connect'}<Journey {atlas} {evidence} />
{:else if page === 'world'}<World {atlas} {evidence} {category} />
{:else if page === 'octopus'}<Octopus {atlas} {evidence} id={route[1]} />
{:else if page === 'company'}{#key company.id}<Reach {atlas} {company} {evidence} section={route[2]} />{/key}
{:else if page === 'network'}<MapPage {atlas} {evidence} company={pair ? null : company} {pair} />
{:else if page === 'stats'}<Stats {atlas} />
{:else}<About stats={atlas.stats} />{/if}
