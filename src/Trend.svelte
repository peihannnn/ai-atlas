<script>
  // One measure over time. Every point links to where the number came from.
  import { money } from './lib/atlas.js'
  let { title, note = '', points } = $props()
  let width = $state(0)
  let active = $state(null)
  const H = 150, pad = { l: 4, r: 12, t: 26, b: 20 }
  const t = (p) => Date.parse(p.date)
  const x0 = $derived(t(points[0])), x1 = $derived(t(points.at(-1)))
  const top = $derived(Math.max(...points.map((p) => p.value)))
  const X = (p) => pad.l + ((t(p) - x0) / (x1 - x0 || 1)) * (width - pad.l - pad.r)
  const Y = (p) => H - pad.b - (p.value / top) * (H - pad.t - pad.b)
  const shown = $derived(points[active ?? points.length - 1])
  const month = (d) => new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  function move(e) {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left
    active = points.reduce((b, p, i) => (Math.abs(X(p) - at) < Math.abs(X(points[b]) - at) ? i : b), 0)
  }
</script>

<div class="trend">
  <h3>{title}</h3>
  <p class="value"><strong>{money(shown.value)}</strong> {month(shown.date)} <a href={shown.source} target="_blank" rel="noreferrer">Source</a></p>
  {#if note}<p class="value">{note}</p>{/if}
  <div bind:clientWidth={width}>
    {#if width}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <svg {width} height={H} role="img" aria-label="{title} from {money(points[0].value)} in {month(points[0].date)} to {money(points.at(-1).value)} in {month(points.at(-1).date)}" onpointermove={move} onpointerleave={() => (active = null)}>
        <line class="axis" x1="0" x2={width} y1={H - pad.b} y2={H - pad.b} />
        <polyline points={points.map((p) => `${X(p)},${Y(p)}`).join(' ')} />
        {#each points as p, i}<circle cx={X(p)} cy={Y(p)} r={p === shown ? 5 : 3} class:on={p === shown} />{/each}
        <text x="0" y={H - 5}>{month(points[0].date)}</text>
        <text x={width - 2} y={H - 5} text-anchor="end">{month(points.at(-1).date)}</text>
      </svg>
    {/if}
  </div>
  <details><summary>All {points.length} figures</summary>
    <table><tbody>{#each points.toReversed() as p}<tr><td>{month(p.date)}</td><td>{money(p.value)}</td>{#if points.some((q) => q.raised)}<td>{p.raised ? `raised ${money(p.raised)}` : 'raise undisclosed'}</td>{/if}<td><a href={p.source} target="_blank" rel="noreferrer">Source</a></td></tr>{/each}</tbody></table>
  </details>
</div>
