<script lang="ts">
  // The line above the drawing. It holds no state: the page owns the words and the category.
  interface Props { words: string; category: string; categories: { id: string; name: string; n: number }[]; total: number; found: number | null; onfirst: () => void; onreset: () => void }
  let { words = $bindable(), category = $bindable(), categories, total, found, onfirst, onreset }: Props = $props()
  let field = $state<HTMLInputElement>()
  function reset() { onreset(); field?.focus({ preventScroll: true }) }
  function key(e: KeyboardEvent) {
    if (e.isComposing) return
    if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); if (found) onfirst() }
    // Escape empties the field first. Only an empty field lets it through to clear the chosen investor.
    if (e.key === 'Escape' && words) { e.preventDefault(); e.stopPropagation(); words = '' }
  }
</script>

<search aria-label="Investors in this comparison">
  <input bind:this={field} bind:value={words} type="text" enterkeyhint="search" autocomplete="off" spellcheck="false" aria-label="Find an investor in this comparison" placeholder="Find among these {total} investors" onkeydown={key} />
  <label>Category <select bind:value={category}><option value="">All</option>{#each categories as c (c.id)}<option value={c.id}>{c.name} ({c.n})</option>{/each}</select></label>
  <p role="status">{#if found === 0}No investor here matches{words.trim() ? ` “${words.trim()}”` : ''}{category && words.trim() ? ' in this category' : ''}.{:else if found}<b>{found}</b> of {total} {found === 1 ? 'matches' : 'match'}{/if}</p>
  {#if found !== null}<div>{#if found}<button onclick={onfirst}>Go to first</button>{/if}<button onclick={reset}>Reset</button></div>{/if}
</search>

<style>
  search { display: flex; align-items: center; gap: 6px 30px; min-height: 46px; margin-bottom: 26px; border-top: 1px solid var(--ink); font-size: 15px; }
  input { width: 250px; height: 45px; padding: 0; border: 0; border-bottom: 1px solid transparent; background: none; }
  input::placeholder { color: var(--muted); opacity: 1; }
  input:hover { border-color: var(--rule); } input:focus { outline: none; border-color: var(--red); box-shadow: inset 0 -1px var(--red); }
  label { color: var(--muted); white-space: nowrap; }
  select { height: 44px; border: 0; background: none; color: var(--ink); font-weight: 600; field-sizing: content; }
  p { color: var(--muted); } b { color: var(--ink); font-variant-numeric: tabular-nums; }
  div { display: flex; gap: 22px; margin-left: auto; }
  button { min-height: 44px; padding: 0; border: 0; background: none; font-weight: 600; color: var(--red); white-space: nowrap; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; } button:hover { text-decoration-thickness: 2px; }
  :global(.compact) search { flex-wrap: wrap; gap: 0 20px; margin-bottom: 14px; }
  :global(.compact) input { width: 100%; font-size: 16px; } :global(.compact) input:not(:focus) { border-bottom-color: var(--rule); }
  :global(.compact) label { width: 100%; } :global(.compact) select { max-width: 230px; font-size: 16px; }
  :global(.compact) p { flex: 1; min-width: 0; overflow-wrap: anywhere; }
</style>
