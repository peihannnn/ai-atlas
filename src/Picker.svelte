<script>
  import { search } from './lib/atlas.js'
  let { atlas, label, placeholder = 'Company name', value = null, onpick } = $props()
  let query = $state(''), open = $state(false), at = $state(0)
  const matches = $derived(open ? search(atlas, query) : [])
  $effect(() => { query = value ? atlas.byId.get(value).name : '' })
  function pick(c) { open = false; query = c.name; onpick(c.id) }
  function key(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(0, Math.min(matches.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))) }
    if (e.key === 'Enter' && matches[at]) pick(matches[at])
    if (e.key === 'Escape') open = false
  }
</script>

<div class="picker">
  <input type="text" role="combobox" aria-expanded={open && !!query} aria-controls="list-{label}" aria-label={label} {placeholder} autocomplete="off" bind:value={query}
    oninput={() => { open = true; at = 0 }} onfocus={(e) => e.currentTarget.select()} onblur={() => setTimeout(() => (open = false), 150)} onkeydown={key} />
  {#if open && query.trim()}
    <ul id="list-{label}" role="listbox">
      {#each matches as m, i (m.id)}
        <li role="option" aria-selected={i === at}><button tabindex="-1" onpointerdown={(e) => { e.preventDefault(); pick(m) }}>{m.name}<span>{m.degree ? `${m.degree} links` : 'no links yet'}</span></button></li>
      {:else}<li class="none">No company with that name</li>{/each}
    </ul>
  {/if}
</div>
