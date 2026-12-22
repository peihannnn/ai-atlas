// The small octopus on the landing page: which company each arm takes hold of,
// and the shape of an arm on its way there. No browser code, so tests can use it.
import { ARMS, finish } from './octopus.js'

// Arms from top to bottom on each side, and where a free hand rests around the
// body, in drawing units from the point where the arms meet.
export const SIDES = { left: [3, 2, 1, 0], right: [4, 5, 6, 7] }
export const HANDS = [[-370, 190], [-410, 40], [-370, -110], [-190, -240], [190, -240], [370, -110], [410, 40], [370, 190]]
const START = [[-1, 0.12], [-0.8, -0.6], [-0.55, -0.85], [-0.2, -1], [0.2, -1], [0.55, -0.85], [0.8, -0.6], [1, 0.12]]
export const HUB = { x: 750, y: 590 }

// Every way to give n names to four arms without crossing them.
const picks = (n) => [...Array(16).keys()].filter((m) => [0, 1, 2, 3].filter((b) => m & (1 << b)).length === n).map((m) => [0, 1, 2, 3].filter((b) => m & (1 << b)))

// seen: companies on screen as { id, side, y }, with y measured from the body in
// drawing units. ids: the company in focus first, then its links, best first.
// Returns one entry per arm: a name on the page, a name held up, or nothing.
export function choose(ids, seen) {
  const arms = Array(8).fill(null), taken = new Set()
  for (const side of ['left', 'right']) {
    const names = ids.map((id) => seen.find((s) => s.id === id && s.side === side)).filter(Boolean).slice(0, 4).sort((a, b) => a.y - b.y)
    const cost = (slots) => slots.reduce((sum, slot, i) => sum + Math.abs(names[i].y - HANDS[SIDES[side][slot]][1]), 0)
    const slots = picks(names.length).reduce((a, b) => (cost(b) < cost(a) ? b : a))
    names.forEach((s, i) => { arms[SIDES[side][slots[i]]] = { id: s.id, onPage: true }; taken.add(s.id) })
  }
  // Free arms hold up links that are not on the screen.
  const rest = ids.slice(1).filter((id) => !taken.has(id) && !seen.some((s) => s.id === id))
  for (const arm of [2, 5, 1, 6, 0, 7]) if (!arms[arm] && rest.length) arms[arm] = { id: rest.shift(), onPage: false }
  return arms
}

// An arm from the body to a point, in screen pixels. curl is the hook at its end.
export function stretch(arm, hub, scale, tip, time, curl = 1) {
  const side = arm < 4 ? -1 : 1, [bx, by] = ARMS[arm].p[0], a = { x: hub.x + (bx - HUB.x) * scale, y: hub.y + (by - HUB.y) * scale }
  const far = Math.hypot(tip.x - a.x, tip.y - a.y), [dx, dy] = START[arm], pull = Math.max(40 * scale, far * 0.45)
  const b = { x: a.x + dx * pull, y: a.y + dy * pull }, c = { x: tip.x - side * far * 0.32, y: tip.y + (tip.y > a.y ? -1 : 1) * far * 0.1 }
  const n = Math.max(24, Math.min(140, Math.round(far / 6))), wave = Math.min(16, 5 + far * 0.03), line = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, w = wave * Math.sin(Math.PI * t) * Math.sin(time * 1.4 - t * 5 + arm * 1.3)
    const x = u ** 3 * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t ** 3 * tip.x, y = u ** 3 * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t ** 3 * tip.y
    line.push({ x: x + w * 0.35, y: y + w })
  }
  // The end curls back, towards the head.
  let { x, y } = line.at(-1), angle = Math.atan2(tip.y - c.y, tip.x - c.x)
  const turn = side * (tip.y < a.y + 60 * scale ? 1 : -1), hook = Math.round(34 * curl)
  for (let i = 0; i < hook; i++) { angle += (turn * 3) / (15 * scale * 2 - i * 0.28 * scale * 2 + 3); x += Math.cos(angle) * 3 * scale * 1.6; y += Math.sin(angle) * 3 * scale * 1.6; line.push({ x, y }) }
  line.forEach((p, i) => { p.r = p.full = ARMS[arm].r * scale * (1 - i / (line.length - 1)) ** 0.8 + 1.6 })
  return finish(line)
}
