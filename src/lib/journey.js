// The connection game: which pairs to connect, which arm holds which company, the
// proof for each jump, and the landscape of lights in the background. No browser code, so tests can use it.
import { evidenceDate, kindOf, neighbours } from './atlas.js'
import { SIZE, single } from './octopus.js'
import { shortName } from './world.js'

// Money on the left, products on the right: group, centre and spread, as parts of the width.
const BANDS = [['Investors', 0.16, 0.135], ['Chips & hardware', 0.365, 0.035], ['Cloud & data', 0.44, 0.035], ['Big tech', 0.525, 0.045], ['Model labs', 0.63, 0.045], ['Applications', 0.735, 0.045], ['Robotics & vehicles', 0.825, 0.032], ['Other AI', 0.92, 0.055]]
// The same number between 0 and 1 for the same text, every time.
export function chance(text) { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296 }

// Linked companies drift to the same height, and all of them push each other apart.
export function landscape(atlas) {
  const nodes = atlas.companies.filter((c) => c.degree).map((c) => {
    const [, middle, spread] = BANDS.find((b) => b[0] === c.group), side = chance(c.id) * 2 - 1
    return { c, home: middle + spread * side, x: middle + spread * side, y: 0.5 + (chance(`${c.id} y`) + chance(`${c.id} yy`) - 1) * 0.62, r: 0.0065 + 0.0046 * Math.sqrt(c.degree) }
  })
  const at = new Map(nodes.map((n) => [n.c.id, n])), ties = nodes.map((n) => neighbours(atlas, n.c.id).map((m) => at.get(m.company.id)))
  for (let step = 0; step < 160; step++) {
    const cool = 1 - step / 160
    nodes.forEach((n, i) => { const mean = ties[i].reduce((s, m) => s + m.y, 0) / ties[i].length; n.y += (mean - n.y) * 0.05 * cool + (0.5 - n.y) * 0.012; n.x += (n.home - n.x) * 0.12 })
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], dx = b.x - a.x, dy = (b.y - a.y) * 0.5, gap = (a.r + b.r) * 1.15, d = Math.hypot(dx, dy)
      if (d >= gap) continue
      const push = (gap - d) / 2 / (d || 1), ux = d ? dx : chance(a.c.id) - 0.5, uy = d ? dy : chance(b.c.id) - 0.5
      a.x -= ux * push * 0.5; b.x += ux * push * 0.5; a.y -= uy * push * 2; b.y += uy * push * 2
    }
    for (const n of nodes) { n.x = Math.max(0.015, Math.min(0.985, n.x)); n.y = Math.max(0.03, Math.min(0.97, n.y)) }
  }
  const low = Math.min(...nodes.map((n) => n.y)), high = Math.max(...nodes.map((n) => n.y))
  return new Map(nodes.map((n) => [n.c.id, { x: n.x, y: (n.y - low) / (high - low) }]))
}

export const PAIRS = [['tencent', 'mistral-ai'], ['intel', 'google'], ['nvidia', 'cursor'], ['microsoft', 'meta'], ['github', 'databricks'], ['salesforce', 'mistral-ai'], ['google', 'harvey'], ['cisco', 'microsoft'], ['openai', 'waymo'], ['cohere', 'anduril-industries']]

// Everything that proves two companies are linked: quoted sentences first, then investments.
export function proofs(atlas, evidence, a, b) {
  const links = atlas.linksOf.get(a).filter((l) => l.from === b || l.to === b), rank = ({ link, item }) => (item.quote ? 4 : 0) + (link.type === 'investment' ? 2 : 0) + (item.cited.length ? 1 : 0)
  return links.flatMap((link) => link.evidence.map((i) => ({ link, item: evidence[i] }))).sort((p, q) => rank(q) - rank(p) || evidenceDate(q.item) - evidenceDate(p.item))
}

// Shares companies out over the eight arms, category by category, and finds each a
// clear place beside its arm. unit is how many drawing units one screen pixel takes,
// so names stay readable at any size. Whatever does not fit is returned as rest.
export function hold(list, unit = 1, most = 20) {
  const { rest: arms, thickness } = single, now = list.slice(0, most), left = list.slice(most), placed = [], spots = []
  const by = Object.values(Object.groupBy(now, (x) => x.c.group)).sort((a, b) => b.length - a.length).flat()
  const hit = (b) => placed.some((p) => b.x < p.x + p.w + 8 && p.x < b.x + b.w + 8 && b.y < p.y + p.h + 5 && p.y < b.y + b.h + 5)
  const covers = (b, own) => arms.reduce((sum, line, a) => { let n = 0; for (let i = 0; i < line.length; i += 2) { const p = line[i], r = thickness(a, i / line.length) * 0.9 + (a === own ? 0 : 8); if (p.x > b.x - r && p.x < b.x + b.w + r && p.y > b.y - r && p.y < b.y + b.h + r) n += 2 } return sum + n }, 0)
  const share = Array.from({ length: 8 }, (_, k) => by.slice(Math.round((k * by.length) / 8), Math.round(((k + 1) * by.length) / 8)))
  share.forEach((mine, arm) => mine.forEach((x, k) => {
    const line = arms[arm], w = (Math.max(shortName(x.c).length * 8, x.small.length * 6.6) + 32) * unit, h = 37 * unit, want = mine.length === 1 ? 0.62 : 0.4 + (k / (mine.length - 1)) * 0.42
    let best = null, least = Infinity
    for (const d of [0, 0.03, -0.03, 0.06, -0.06, 0.09, -0.09, 0.13, -0.13, 0.18, -0.18, 0.24, -0.24, -0.3, -0.36]) {
      const t = Math.min(0.86, want + d), index = Math.floor(t * (line.length - 1)), p = line[index], gap = thickness(arm, t) + 6
      for (const right of [false, true]) {
        const b = { x: right ? p.x + gap : p.x - gap - w, y: p.y - h / 2, w, h, right, index }
        if (b.x < 4 || b.x + w > SIZE.w - 4 || b.y < 4 || hit(b)) continue
        const cost = covers(b, arm) * 3 + Math.abs(d) * 25
        if (cost < least) { best = b; least = cost }
      }
    }
    if (best) { placed.push(best); spots.push({ ...x, ...best, arm }) } else left.push(x)
  }))
  return { spots, rest: left }
}

// The companies linked to one, as sheets of names on arms. The goal always comes first.
export function sheets(atlas, id, goal, unit) {
  let list = neighbours(atlas, id).map((n) => { const paid = n.links.find((l) => l.type === 'investment'); return { c: n.company, id: n.company.id, small: kindOf(paid ?? n.links[0]), paid: paid ? (paid.from === id ? 'out' : 'in') : null } })
    .sort((a, b) => (b.id === goal) - (a.id === goal) || b.c.degree - a.c.degree || a.c.name.localeCompare(b.c.name))
  const out = []
  while (list.length) { const { spots, rest } = hold(list, unit); if (!spots.length) break; out.push(spots); list = rest }
  return out
}

// The companies that all connect to each other. A few small ones stand apart.
export function connected(atlas) {
  const seen = new Set(['openai'])
  for (const id of seen) for (const n of neighbours(atlas, id)) seen.add(n.company.id)
  return seen
}

// The landing page: eight companies whose investors are on record, one for each arm.
export const PICKS = ['mistral-ai', 'figure-ai', 'deepseek', 'anthropic', 'openai', 'perplexity', 'databricks', 'moonshot-ai-kimi']
// Their names, so the page can draw before the data has arrived.
export const LABELS = ['Mistral AI', 'Figure AI', 'DeepSeek', 'Anthropic', 'OpenAI', 'Perplexity', 'Databricks', 'Moonshot AI']

// Who invested in a company, best connected first, each with a name short enough for an arm.
const BRIEF = { 'institutional-venture-partners': 'IVP' }
export const backersOf = (atlas, id) => atlas.linksOf.get(id).filter((l) => l.type === 'investment' && l.to === id).map((link) => { const c = atlas.byId.get(link.from); return { id: c.id, link, degree: c.degree, name: BRIEF[c.id] ?? shortName(c) } }).sort((a, b) => b.degree - a.degree)

// The investors behind the most of the eight companies. There can be a tie.
export function sharedBackers(atlas) {
  const arms = new Map()
  PICKS.forEach((id, arm) => { for (const b of backersOf(atlas, id)) arms.set(b.id, { ...b, arms: [...(arms.get(b.id)?.arms ?? []), arm] }) })
  const most = Math.max(...[...arms.values()].map((b) => b.arms.length))
  return [...arms.values()].filter((b) => b.arms.length === most)
}

// The one piece of evidence to show in a line or two: a whole, short, recent quote if there is one,
// and a press report only if nothing firmer exists.
const whole = (e) => /[.!?”"]$/.test(e.quote)
const rank = (e) => (!e.quote ? 1 : !whole(e) ? 0 : e.quote.length > 200 ? 2 : 3) - (e.reported ? 2.5 : 0)
export const recordsOf = (evidence, link) => link.evidence.map((i) => evidence[i]).sort((a, b) => rank(b) - rank(a) || evidenceDate(b) - evidenceDate(a))
export function proofOf(evidence, link) {
  const e = recordsOf(evidence, link)[0]
  const paper = (c) => (c.publisher || new URL(c.url).hostname).replace(/^www\./, '')
  const day = (c) => c.date && (/^\d{4}-\d\d-\d\d$/.test(c.date) ? new Date(c.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : c.date)
  const sources = [e.quote && e.pageUrl && { text: 'Wikipedia', url: e.pageUrl }, ...e.cited.filter((c, i) => e.cited.findIndex((d) => d.url === c.url) === i).map((c) => ({ text: [paper(c), day(c)].filter(Boolean).join(', '), url: c.url }))].filter(Boolean)
  return { quote: e.quote ? e.quote + (whole(e) ? '' : '…') : null, note: e.note?.replace(/, (First|Funding|Earlier)/, (m) => m.toLowerCase()), reported: e.reported, alone: !!e.quote && !e.cited.length, sources }
}

// Who put money into the most companies here, and which ones.
export function topBackers(atlas, most) {
  const into = new Map()
  for (const l of atlas.links) if (l.type === 'investment') into.set(l.from, (into.get(l.from) ?? new Set()).add(l.to))
  return [...into].map(([id, to]) => ({ c: atlas.byId.get(id), n: to.size, to: [...to].map((t) => atlas.byId.get(t)).sort((a, b) => b.degree - a.degree) }))
    .sort((a, b) => b.n - a.n || b.c.degree - a.c.degree).slice(0, most)
}
