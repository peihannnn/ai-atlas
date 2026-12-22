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
  import Landing from './Landing.svelte'
  import World from './World.svelte'
  import { CATEGORIES } from './lib/world.js'
  import Picker from './Picker.svelte'
  import Stats from './Stats.svelte'
  let { data, evidence } = $props()
  // svelte-ignore state_referenced_locally
  const atlas = buildAtlas(data)
  let hash = $state(location.hash)
  const route = $derived(hash.replace(/^#\/?/, '').split('/'))
  const company = $derived(atlas.byId.get(route[1]) ?? null)
  const pair = $derived(route[0] === 'path' && company && atlas.byId.has(route[2]) ? [route[1], route[2]] : null)
  const page = $derived(route[0] === 'company' && company ? 'company' : pair || route[0] === 'network' ? 'network' : ['money', 'ask'].includes(route[0]) ? 'money' : ['stats', 'about'].includes(route[0]) ? route[0] : route[0] === 'octopus' && company ? 'octopus' : ['arms', 'category'].includes(route[0]) ? 'world' : 'home')
  const category = $derived(route[0] === 'category' ? CATEGORIES.findIndex((c) => c.slug === route[1]) : -1)
  const storyId = $derived(route[0] === 'ask' && STORIES.some((s) => s.id === route[1]) ? route[1] : 'map')
  const open = (id) => (location.hash = `#/company/${id}`)
  const title = $derived(page === 'company' ? `${company.name} | AI Atlas` : page === 'home' ? 'AI Atlas: how the AI companies are connected' : page === 'world' ? (category < 0 ? 'Eight arms | AI Atlas' : `${CATEGORIES[category].name} | AI Atlas`) : page === 'octopus' ? `${company.name} as an octopus | AI Atlas` : page === 'money' ? 'Money map | AI Atlas' : `${page[0].toUpperCase()}${page.slice(1)} | AI Atlas`)
</script>

<svelte:head><title>{title}</title></svelte:head>
<svelte:window onhashchange={() => { const was = page; hash = location.hash; if (page !== 'money' || was !== 'money') tick().then(() => scrollTo(0, 0)) }} />

<header class={[page === 'money' && 'inset']}>
  <a class="brand" href="#/"><Logo /><span>AI Atlas</span></a>
  <Picker {atlas} label="Find a company" placeholder="Search a company" onpick={open} />
  <nav>{#each [['money', 'Money map'], ['network', 'Network'], ['stats', 'Stats'], ['about', 'About']] as [p, label]}<a href="#/{p}" aria-current={page === p ? 'page' : undefined}>{label}</a>{/each}</nav>
</header>
{#if page === 'money'}<Home {atlas} {evidence} {storyId} />
{:else if page === 'home'}<Landing {atlas} {evidence} />
{:else if page === 'world'}<World {atlas} {evidence} {category} />
{:else if page === 'octopus'}<Octopus {atlas} {evidence} id={route[1]} />
{:else if page === 'company'}{#key company.id}<Reach {atlas} {company} {evidence} />{/key}
{:else if page === 'network'}<MapPage {atlas} {evidence} company={pair ? null : company} {pair} />
{:else if page === 'stats'}<Stats {atlas} />
{:else}<About stats={atlas.stats} />{/if}
