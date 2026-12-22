<script>
  import { markNames } from './lib/atlas.js'
  let { item, companies } = $props()
  const parts = $derived(item.quote ? markNames(item.quote, companies) : [])
  const host = (u) => new URL(u).hostname.replace(/^www\./, '')
</script>

<figure>
  {#if item.quote}
    <blockquote>“{#each parts as p}{#if p.name}<mark>{p.text}</mark>{:else}{p.text}{/if}{/each}”</blockquote>
  {:else}
    <p class="note">{item.note}{item.reported ? ' (press report)' : ''}</p>
  {/if}
  <figcaption>
    {#each item.cited as c}
      <span class="cite"><a href={c.url} target="_blank" rel="noreferrer">{c.publisher || host(c.url)}{#if c.title}: {c.title}{/if}</a>{#if c.date}{' '}<time>{c.date}</time>{/if}</span>
    {/each}
    {#if item.pageUrl}<a class="from-wiki" href={item.pageUrl} target="_blank" rel="noreferrer">Quoted from Wikipedia: {item.page}</a>{/if}
  </figcaption>
</figure>
