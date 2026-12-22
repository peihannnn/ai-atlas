<script>
  import { money } from './lib/atlas.js'
  import Tile from './Tile.svelte'
  let { list } = $props()
  const month = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
</script>

<section class="worth">
  <h3>What they are worth</h3>
  <p class="small">Latest valuation collected, from Epoch AI</p>
  <ul>{#each list as x (x.company.id)}
    <li><Tile company={x.company} size={22} /><a class="name" href="#/company/{x.company.id}">{x.company.name.replace(/ \(.*/, '')}</a>
      <a class="value" href={x.source} target="_blank" rel="noreferrer" title="{month(x.date)}, open source">{money(x.value)}</a>
      <span class="bar"><i style="width:{Math.max(0.8, (x.value / list[0].value) * 100)}%"></i></span></li>
  {/each}</ul>
</section>
