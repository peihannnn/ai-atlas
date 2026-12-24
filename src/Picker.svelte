<script>
  import { search } from './lib/atlas.js'
  let { atlas, label, placeholder = 'Company name', value = null, onpick } = $props()
  const uid = $props.id()
  let query = $state(''), open = $state(false), at = $state(0), input = $state(), room = $state(400)
  const matches = $derived(open ? search(atlas, query) : [])
  $effect(() => { query = value ? atlas.byId.get(value).name : '' })
  // The list ends where the window does, or where the phone's keyboard starts.
  function show() { const view = visualViewport; room = Math.max(130, (view ? view.offsetTop + view.height : innerHeight) - input.getBoundingClientRect().bottom - 18); open = true }
  function pick(c) { open = false; query = c.name; onpick(c.id) }
  function key(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) { at = 0; show(); return }
      at = Math.max(0, Math.min(matches.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))
      document.getElementById(`${uid}-${at}`)?.scrollIntoView({ block: 'nearest' })
    }
    if (e.key === 'Enter' && matches[at]) pick(matches[at])
    if (e.key === 'Escape' && open) { e.stopPropagation(); open = false }
  }
</script>

<svelte:window onresize={() => open && show()} />
<div class="picker">
  <input bind:this={input} type="text" role="combobox" aria-expanded={open && !!query.trim()} aria-controls="{uid}-list" aria-activedescendant={open && matches[at] ? `${uid}-${at}` : undefined} aria-autocomplete="list" aria-label={label} {placeholder} autocomplete="off" bind:value={query}
    oninput={() => { at = 0; show() }} onfocus={(e) => e.currentTarget.select()} onblur={() => (open = false)} onkeydown={key} />
  {#if open && query.trim()}
    <!-- Pressing keeps the cursor in the box; letting go on a name chooses it. -->
    <ul id="{uid}-list" role="listbox" aria-label={label} style:max-height="{room}px" onpointerdown={(e) => e.pointerType === 'mouse' && e.preventDefault()} onmousedown={(e) => e.preventDefault()}>
      {#each matches as m, i (m.id)}
        <li id="{uid}-{i}" role="option" aria-selected={i === at}><button tabindex="-1" onclick={() => pick(m)}>{m.name}<span>{m.degree ? `${m.degree} connection${m.degree === 1 ? '' : 's'}` : 'none found yet'}</span></button></li>
      {:else}<li class="none">Nothing found. Try a shorter name, or its English name.</li>{/each}
    </ul>
  {/if}
</div>
