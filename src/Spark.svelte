<script>
  // A valuation history small enough to sit inside a lab's card. Its own scale.
  let { points, width = 64, height = 26 } = $props()
  const t = (p) => Date.parse(p.date)
  const x0 = $derived(t(points[0])), x1 = $derived(t(points.at(-1))), top = $derived(Math.max(...points.map((p) => p.value)))
  const xy = $derived(points.map((p) => [2 + ((t(p) - x0) / (x1 - x0 || 1)) * (width - 7), height - 3 - (p.value / top) * (height - 7)]))
  const line = $derived(xy.map((p) => p.map((v) => v.toFixed(1)).join()).join(' '))
</script>

<svg class="spark" {width} {height} aria-hidden="true"><polygon points="2,{height} {line} {xy.at(-1)[0]},{height}" /><polyline points={line} /><circle cx={xy.at(-1)[0]} cy={xy.at(-1)[1]} r="3" /></svg>
