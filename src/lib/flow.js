// Works out where everything in the home page picture goes.
const HEAD = 42, SPLIT = 12

export function layoutFlow({ columns, lines }, width, narrow) {
  const STEP = narrow ? 6 : 8, ROW = narrow ? 26 : 36, CARD = narrow ? 44 : 56, GAP = 6
  const BOX = narrow ? 124 : Math.min(236, width * 0.27), LABEL = narrow ? Math.min(150, width * 0.42) : Math.min(272, width * 0.3)
  const colOf = new Map(), hubs = new Set()
  columns.forEach((groups, c) => groups.forEach((g) => g.ids.forEach((id) => { colOf.set(id, c); if (g.hub) hubs.add(id) })))
  const shown = lines.filter((l) => colOf.has(l.a) && colOf.has(l.b))
  const ends = new Map([...colOf.keys()].map((id) => [id, []]))
  for (const l of shown) { ends.get(l.a).push({ l, to: l.b }); ends.get(l.b).push({ l, to: l.a }) }

  // Reorder each list so that lines cross less: sit near the average of your links.
  // Labs keep the order they were given, so the best known stay near the top.
  const lists = columns.map((groups) => [...groups]), order = columns.map((groups) => groups.map((g) => [...g.ids]))
  const spot = new Map()
  const index = () => order.forEach((groups) => { const flat = groups.flat(); flat.forEach((id, i) => spot.set(id, (i + 0.5) / flat.length)) })
  index()
  const middle = (id) => { const e = ends.get(id); return e.length ? e.reduce((s, x) => s + spot.get(x.to), 0) / e.length : 0.5 }
  const mean = (ids) => ids.reduce((s, id) => s + middle(id), 0) / ids.length
  for (let n = 0; n < 12; n++) order.forEach((groups, c) => {
    if (lists[c].some((g) => g.hub)) return
    // Groups on the same side can swap places too, but investors stay first.
    if (groups.length > 1) {
      const rank = groups.map((ids, i) => [lists[c][i].first ? -1 : mean(ids), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i)
      lists[c] = rank.map((i) => lists[c][i])
      groups.splice(0, groups.length, ...rank.map((i) => groups[i]))
    }
    groups.forEach((ids) => { const m = new Map(ids.map((id) => [id, middle(id)])); ids.sort((a, b) => m.get(a) - m.get(b)) })
    index()
  })

  const size = (id) => {
    const c = colOf.get(id), left = ends.get(id).filter((e) => colOf.get(e.to) < c).length
    return Math.max(hubs.has(id) ? CARD : colOf.get(id) > 0 && colOf.get(id) < columns.length - 1 ? 30 : ROW, Math.max(left, ends.get(id).length - left) * STEP + 6)
  }
  const tall = (groups) => groups.reduce((h, ids, i) => h + HEAD + (i ? SPLIT : 0) + ids.reduce((s, id) => s + size(id) + GAP, 0), 0)
  const height = Math.max(...order.map(tall))
  const nodes = new Map(), titles = [], last = columns.length - 1
  order.forEach((groups, c) => {
    const box = lists[c].some((g) => g.hub) || (c > 0 && c < last)
    const w = box ? BOX : LABEL
    const x = c === 0 ? 0 : c === last ? width - w : (width - w) / 2
    const align = box ? 'center' : c === 0 ? 'end' : 'start'
    let y = (height - tall(groups)) / 2
    groups.forEach((ids, g) => {
      if (g) y += SPLIT
      const { title, of } = lists[c][g]
      // First titles line up along the top; the lists are centred below them.
      titles.push({ title, more: of > ids.length ? `${ids.length} of ${of}` : '', x, y: g ? y : 0, w, align })
      y += HEAD
      for (const id of ids) { const h = size(id); nodes.set(id, { id, x, y, w, h, box, hub: hubs.has(id), align }); y += h + GAP }
    })
  })

  // Give every line its own place on the edge of the box, ordered by where it goes.
  const at = new Map()
  for (const [id, list] of ends) for (const side of [-1, 1]) {
    const here = list.filter((e) => Math.sign(colOf.get(e.to) - colOf.get(id)) === side)
    const n = nodes.get(id), mid = (e) => nodes.get(e.to).y + nodes.get(e.to).h / 2
    here.sort((a, b) => mid(a) - mid(b) || a.l.kind.localeCompare(b.l.kind))
    here.forEach((e, i) => at.set(`${e.l.key}|${id}`, { x: side < 0 ? n.x : n.x + n.w, y: n.y + n.h / 2 + (i - (here.length - 1) / 2) * STEP }))
  }
  const paths = shown.map((l) => {
    let p = at.get(`${l.key}|${l.a}`), q = at.get(`${l.key}|${l.b}`)
    const start = p.x > q.x ? l.b : l.a
    if (p.x > q.x) [p, q] = [q, p]
    const bend = (q.x - p.x) * 0.5
    // Which way the money moves along the line, for the moving dots.
    return { ...l, back: l.links[0].from !== start, d: `M${p.x},${p.y}C${p.x + bend},${p.y} ${q.x - bend},${q.y} ${q.x},${q.y}` }
  })
  return { height, nodes: [...nodes.values()], titles, paths }
}
