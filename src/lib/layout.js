// Works out where each name sits. Chinese labs are pulled to the right and
// the others to the left; names are then pushed apart until none overlap.
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'

const HOME_X = { US: 0.27, Europe: 0.42, China: 0.77 }

export function boxOf(node, compact) {
  const size = node.kind === 'company' ? (compact ? 12 : 15) : compact ? 11 : 13
  const labelled = node.kind === 'company' || node.named
  if (!labelled) return { w: 9, h: 9, size, labelled }
  const pad = node.kind === 'company' ? 20 : 8
  return { w: node.name.length * size * 0.56 + pad, h: size + (node.kind === 'company' ? 14 : 8), size, labelled }
}

// `previous` holds the last positions, so selecting a name nudges the map
// instead of reshuffling it.
export function layout({ nodes, links }, width, height, previous = new Map()) {
  const compact = width < 560
  const placed = nodes.map((n) => ({ ...n, ...boxOf(n, compact), ...previous.get(n.id) }))
  const edges = links.map((l) => ({ ...l }))
  const oneRegion = new Set(nodes.filter((n) => n.region).map((n) => n.region)).size < 2
  const homeX = (n) => (n.region && !oneRegion ? HOME_X[n.region] : 0.5) * width

  const sim = forceSimulation(placed)
    .force('link', forceLink(edges).id((d) => d.id).distance(compact ? 60 : 110).strength(0.25))
    .force('charge', forceManyBody().strength((d) => (d.kind === 'company' ? -900 : -200)))
    .force('x', forceX(homeX).strength((d) => (d.region ? 0.28 : 0.03)))
    .force('y', forceY(height / 2).strength(compact ? 0.05 : 0.06))
    .force('collide', forceCollide((d) => (d.labelled ? d.h : 7)))
    .stop()
  if (previous.size) sim.alpha(0.08)
  sim.tick(260)

  for (let pass = 0; pass < 220; pass++) {
    let moved = false
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j]
        const ox = (a.w + b.w) / 2 + 6 - Math.abs(a.x - b.x)
        const oy = (a.h + b.h) / 2 + 5 - Math.abs(a.y - b.y)
        if (ox <= 0 || oy <= 0) continue
        moved = true
        const axis = ox < oy ? 'x' : 'y'
        const push = (Math.min(ox, oy) / 2 + 0.1) * (a[axis] < b[axis] ? 1 : -1)
        a[axis] -= push
        b[axis] += push
      }
    }
    for (const n of placed) {
      n.x = Math.max(n.w / 2 + 4, Math.min(width - n.w / 2 - 4, n.x))
      n.y = Math.max(n.h / 2 + 4, Math.min(height - n.h / 2 - 4, n.y))
    }
    if (!moved) break
  }
  return { nodes: placed, links: edges }
}
