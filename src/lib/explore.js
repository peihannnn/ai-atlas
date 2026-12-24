// The logic behind Explore: addresses, which neighbours to show, where they go, and what a
// piece of evidence says about money. No browser code, so tests can use it.
import { TIES, neighbours, otherEnd, tieOf } from './atlas.js'
import { recordsOf } from './journey.js'
import { KINDS } from './creatures.js'
import { shortName } from './world.js'

export const START = 'openai'
// What each view asks, for a wide screen and for a phone, and what its companies are called in a count.
export const FILTERS = [
  { id: 'all', name: 'Overview', ask: (n) => `Who is connected to ${n}?`, short: (n) => n, one: 'unique connection', more: 'unique connections' },
  { id: 'funded', name: 'Funded by', ask: (n) => `Who invested in ${n}?`, short: (n) => `${n}’s investors`, one: 'recorded investor', more: 'recorded investors', key: (n) => ['Investor', n] },
  { id: 'backs', name: 'Invested in', ask: (n) => `Which companies did ${n} invest in?`, short: (n) => `${n}’s investments`, one: 'recorded investment', more: 'recorded investments', key: (n) => [n, 'recipient'] },
  { id: 'business', name: 'Business', ask: (n) => `Who does ${n} do business with?`, short: (n) => `${n}’s business ties`, one: 'business tie', more: 'business ties' },
  { id: 'other', name: 'Other', ask: (n) => `What other ties does ${n} have?`, short: (n) => `${n}’s other ties`, one: 'other tie', more: 'other ties' },
]

// ---- Addresses: #/sea/openai/nvidia?type=investment&from=nvidia&record=1x9k2f0&filter=funded&view=list
export function parseHash(hash) {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  return { parts: path.split('/').map((p) => { try { return decodeURIComponent(p) } catch { return p } }), query: Object.fromEntries(new URLSearchParams(query)) }
}
/** @param {{ focus?: string, pair?: string, type?: string, from?: string, record?: string, filter?: string, also?: string, view?: string }} state */
export function exploreHash({ focus, pair, type, from, record, filter, also, view }) {
  const q = new URLSearchParams()
  if (pair && type) { q.set('type', type); if (from) q.set('from', from); if (record) q.set('record', record) }
  if (filter && filter !== 'all') q.set('filter', filter)
  if (also && filter === 'funded') q.set('also', also)
  if (view) q.set('view', view)
  return `#/sea/${focus}${pair ? `/${pair}` : ''}${q.size ? `?${q}` : ''}`
}
// The same record gets the same key however the data is ordered.
export function recordKey(e) {
  let h = 0xcbf29ce484222325n
  for (const ch of [e.type, e.from, e.to, e.quote ?? e.note, e.page ?? e.cited[0]?.url].join('|')) h = BigInt.asUintN(64, (h ^ BigInt(ch.codePointAt(0))) * 0x100000001b3n)
  return h.toString(36)
}

// ---- What a line says
export const ONE_WAY = new Set(['investment', 'supply', 'acquisition', 'ownership', 'people'])
export const VERB = { investment: 'invested in', supply: 'supplied', partnership: 'partnered with', acquisition: 'acquisition of', ownership: 'parent of', people: 'staff went to', rival: 'competes with', legal: 'legal dispute with' }
const CLAIM = {
  acquisition: (a, b) => `${a} acquired or agreed to acquire ${b}`, ownership: (a, b) => `${b} is, or was, part of ${a}`,
  people: (a, b) => `People from ${a} founded or joined ${b}`, legal: (a, b) => `${a} and ${b} have been in a legal dispute`, supply: (a, b) => `${a} supplied technology to ${b}`,
}
export const claimOf = (atlas, l) => { const [a, b] = [l.from, l.to].map((id) => shortName(atlas.byId.get(id))); return CLAIM[l.type]?.(a, b) ?? `${a} ${VERB[l.type]} ${b}` }

// ---- Who is connected. Each pair once, with every link kept, filed under the groups it belongs to.
const ORDER = ['funded', 'backs', 'business', 'other']
export function pairsOf(atlas, focus, filter = 'all') {
  return neighbours(atlas, focus).map((n) => {
    const groups = ORDER.filter((g) => n.links.some((l) => tieOf(l, focus) === g)), group = filter === 'all' ? groups[0] : filter
    const links = n.links.toSorted((a, b) => (tieOf(b, focus) === group) - (tieOf(a, focus) === group) || b.evidence.length - a.evidence.length)
    return { id: n.company.id, company: n.company, links, link: links[0], group, groups, weight: links.filter((l) => tieOf(l, focus) === group).reduce((s, l) => s + l.evidence.length, 0) }
  }).filter((p) => p.groups.includes(p.group)).sort((a, b) => b.weight - a.weight || b.company.degree - a.company.degree || a.company.name.localeCompare(b.company.name))
}
// Investors that also have a recorded partnership or supply deal with the same company.
export const alsoWork = (pairs) => pairs.filter((p) => p.links.some((l) => l.type === 'partnership' || l.type === 'supply'))
export const countsOf = (atlas, focus) => Object.fromEntries(FILTERS.map((f) => [f.id, pairsOf(atlas, focus, f.id).length]))

// A sample with a place for every kind of tie. A chosen pair is always in it.
export function sample(pairs, filter, small, keep = null) {
  const by = Object.fromEntries(ORDER.map((g) => [g, pairs.filter((p) => p.group === g)])), n = (g) => by[g].length
  let room
  if (filter !== 'all') room = { [filter]: small ? 3 : ['funded', 'backs'].includes(filter) ? 7 : 5 }
  else if (small) {
    const below = ['backs', 'business', 'other'].filter(n)
    room = Object.fromEntries(below.map((g) => [g, 1])); room.funded = 3
    if (below.length < 3 && below.length) room[below[0]] += n('funded') ? 1 : 3 - below.length
  } else {
    const rows = !!n('funded') + !!n('backs'), side = rows === 2 ? 1 : rows ? 2 : 3
    const alone = !n('business') && !n('other') ? 7 : 5
    room = { funded: n('backs') ? 3 : alone, backs: n('funded') ? 2 : alone, business: side, other: side }
  }
  return ORDER.flatMap((g) => {
    const some = by[g].slice(0, room[g] ?? 0), kept = by[g].find((p) => p.id === keep)
    if (kept && !some.includes(kept)) { if (some.length) some[some.length - 1] = kept; else some.push(kept) }
    return some
  })
}

// ---- Where everything goes. measure(text, font size) gives a width, so names never run into each other.
const SPREAD = { 1: [0.5], 2: [0.27, 0.73], 3: [0.17, 0.5, 0.83], 4: [0.12, 0.37, 0.63, 0.88], 5: [0.1, 0.3, 0.5, 0.7, 0.9] }
export function wrap(name, room, size, measure) {
  const lines = ['']
  for (const word of name.split(' ')) { const next = `${lines.at(-1)} ${word}`.trim(); if (lines.at(-1) && measure(next, size) > room) lines.push(word); else lines[lines.length - 1] = next }
  return lines
}
export function layout({ shown, name, w, h, small, filter, measure, says = null }) {
  // The smallest phones get smaller names, so three still fit side by side.
  const size = small ? (w < 310 ? 12.5 : 15) : 18, art = small ? (w < 310 ? 64 : 74) : Math.max(66, Math.min(116, h * 0.15)), hero = small ? 112 : Math.max(112, Math.min(168, h * 0.225)), heroSize = small ? 26 : 32
  const place = (p, x, y, room, kindRow = !small) => { const lines = wrap(shortName(p.company), room, size, measure), text = Math.max(...lines.map((l) => measure(l, size)), kindRow ? measure(KINDS[p.company.group].label, 14) : 0, 60); return { ...p, x, y, art, lines, wide: Math.max(art * 1.25, text + 8), high: art + 6 + lines.length * size * 1.18 + (kindRow ? 19 : 0) } }
  const nameLines = wrap(name, w * 0.42, heroSize, measure), focus = { x: w / 2, y: 0, art: hero, lines: nameLines, size: heroSize, wide: Math.max(hero, ...nameLines.map((l) => measure(l, heroSize) * 1.04)), high: hero + 4 + nameLines.length * heroSize * 1.1 + (small ? 0 : 20) }
  const of = (g) => shown.filter((p) => p.group === g)
  let top = of('funded'), bottom = of('backs'), left = of('business'), right = of('other'), far = []
  if (small) { bottom = [...bottom, ...left, ...right]; left = []; right = [] }
  // One kind of money tie on its own: a row of five, and one more at each side.
  if (top.length > 5) { left = top.slice(5, 6); right = top.slice(6); top = top.slice(0, 5) }
  if (bottom.length > 5) { left = bottom.slice(5, 6); right = bottom.slice(6); bottom = bottom.slice(0, 5) }
  const mirror = filter === 'other' ? -1 : 1, columns = !small && (filter === 'business' || filter === 'other')
  // Every line says the same thing in a view of money, so one key explains them all.
  const plain = filter === 'funded' || filter === 'backs'
  const nodes = [], edges = []
  // The height a phone's map would like. The page scrolls, so it can have it.
  let need = 0, roof = null
  // The best connected sits in the middle of a row, the next ones outwards.
  const row = (list, y, up) => {
    // Only the middle has room for a very long name.
    const edge = list.length > 2 ? 2 * (SPREAD[list.length]?.[0] ?? 0.5) * w : Infinity, long = list.findIndex((p) => place(p, 0, 0, edge).wide > edge)
    if (long > 0) list = [list[long], ...list.filter((_, i) => i !== long)]
    if (small && long >= 0 && place(list[0], 0, 0, edge).wide > 0.33 * w + 18) list = list.slice(0, -1)
    const xs = SPREAD[list.length] ?? [], order = xs.map((x, i) => i).sort((a, b) => Math.abs(xs[a] - 0.5) - Math.abs(xs[b] - 0.5) || a - b), step = xs.length > 1 ? (xs[1] - xs[0]) * w - 18 : w * 0.5
    list.forEach((p, i) => { const slot = order[i], n = place(p, xs[slot] * w, y, Math.min(step, 200, 2 * Math.min(xs[slot], 1 - xs[slot]) * w - 6)); if (up) n.y = y - n.high; nodes.push({ ...n, side: up ? 'bottom' : 'top', out: Math.abs(slot - (xs.length - 1) / 2) }) })
  }
  if (columns) {
    const list = [...left, ...right], near = list.slice(0, 2); far = list.slice(2)
    focus.x = w / 2 + mirror * w * (list.length > 2 ? 0.3 : 0.2); focus.y = (h - focus.high) / 2
    const cy = focus.y + focus.art / 2
    near.forEach((p, i) => { const n = place(p, w / 2 - mirror * w * (far.length ? 0.07 : 0.25), 0, 150); n.y = (near.length === 1 ? cy : cy + (i ? 1 : -1) * Math.min(h * 0.2, cy * 0.55)) - n.high / 2 + (near.length > 1 ? (i ? 14 : -14) : 0); nodes.push({ ...n, side: 'near' }) })
    far.forEach((p, i) => { const n = place(p, w / 2 - mirror * w * 0.385, 0, 150), at = far.length === 1 ? 0 : far.length === 2 ? i * 2 - 1 : [0, -1, 1][i]; n.y = at < 0 ? 0 : at > 0 ? h - n.high : cy - n.high / 2; nodes.push({ ...n, side: 'far', at }) })
  } else {
    const high = (list) => Math.max(0, ...list.map((p) => place(p, 0, 0, Math.min(200, ((SPREAD[list.length]?.[1] ?? 1) - (SPREAD[list.length]?.[0] ?? 0)) * w - 18)).high))
    const sides = Math.max(left.length, right.length), pitch = Math.max(art + 66, ...[...left, ...right].map((p) => place(p, 0, 0, 180).high + 12)), mid = Math.max(focus.high, sides * pitch), a = high(top), b = high(bottom), rows = !!top.length + !!bottom.length
    need = Math.ceil(a + b + mid + rows * 84)
    const gap = rows ? Math.min(small ? 104 : 130, (h - a - b - mid) / rows) : 0, start = Math.max(0, (h - a - b - mid - gap * rows) / 2)
    const midTop = start + a + (top.length ? gap : 0)
    focus.y = midTop + (mid - focus.high) / 2; roof = midTop
    row(top, start + a, true); row(bottom, midTop + mid + (bottom.length ? gap : 0), false)
    const cy = sides > 1 ? midTop + mid / 2 : focus.y + focus.art / 2
    for (const [list, x] of [[left, Math.max(w * 0.1, 76)], [right, w - Math.max(w * 0.1, 76)]]) list.forEach((p, i) => { const n = place(p, x, 0, Math.min(180, 2 * Math.min(x, w - x))); n.y = cy + (i - (list.length - 1) / 2) * pitch - (list.length > 1 ? n.high / 2 : art / 2); nodes.push({ ...n, side: x < w / 2 ? 'left' : 'right', at: i - (list.length - 1) / 2 }) })
  }
  const f = focus, fm = f.y + f.art / 2, half = f.art * 0.6
  for (const n of nodes) {
    const s = Math.sign(n.x - f.x), cx = n.x, below = n.y + n.high + 5, side = n.x - s * (n.wide / 2 + 8), my = n.y + n.art / 2
    // Four points of a curve from the neighbour to the focus, and how far along the label sits.
    let c, t = 0.5
    if (n.side === 'bottom') {
      const g = f.y - below
      if (!s || !n.out) c = [[cx, below], [cx, below + g / 3], [cx, below + (g * 2) / 3], [cx, f.y - 6]]
      else if (n.out <= 1 && nodes.filter((m) => m.side === 'bottom').length > 3) c = [[cx, below], [cx, below + g * 0.55], [f.x + s * half * 1.1, below + g * 0.45], [f.x + s * half * 0.55, f.y + 4]]
      else c = [[cx, below], [cx, below + (roof - below) * 0.8], [f.x + s * (half + Math.abs(cx - f.x) * 0.42), Math.min(f.y + f.art * 0.02, roof + 14)], [f.x + s * (half + 6), f.y + f.art * (small ? 0.12 : 0.24)]]
    } else if (n.side === 'top') {
      const fb = f.y + f.high + 5, g = n.y - 6 - fb
      if (!s || !n.out) c = [[cx, n.y - 6], [cx, n.y - 6 - g / 3], [cx, fb + g / 3], [cx, fb]]
      else c = [[cx, n.y - 6], [cx, n.y - 6 - g * 0.7], [f.x + s * (Math.abs(cx - f.x) * 0.55 + 30), fb + (n.out > 1 ? 0 : g * 0.2)], [f.x + s * Math.min(f.wide / 2 + 6, Math.abs(cx - f.x) * 0.6), fb - (n.out > 1 ? 22 : 8)]]
    } else if (n.side === 'far' && n.at) {
      const up = n.at < 0, y = up ? n.y + 22 : n.y + n.high - 22, ey = up ? f.y - 6 : f.y + f.high + 6
      c = [[side, y], [cx - s * w * 0.42, y + n.at * 12], [f.x, y + n.at * 6], [f.x, ey]]; t = 0.3
    } else {
      const ey = n.side === 'far' ? fm : fm + (n.side === 'near' ? Math.sign(my - fm) * 34 : n.at * 34), ex = f.x + s * (half + 6)
      c = [[side, my], [side - s * Math.abs(side - ex) * 0.4, my], [ex + s * Math.abs(side - ex) * 0.4, ey], [ex, ey]]
      if (n.side === 'far') t = 0.22
    }
    edges.push({ id: n.id, c, t, verb: plain ? 0 : measure(VERB[n.link.type], 14) * 0.94 + (small ? 8 : 12), says: says ? measure(says(n), 15) + 26 : 0 })
  }
  // Each verb slides along its line until it is clear of every name, picture and other verb.
  // On a short upright line it sits beside it instead, so the arrow stays whole.
  const full = [{ l: f.x - f.art * 0.6, r: f.x + f.art * 0.6, t: f.y, b: f.y + f.art }, { l: f.x - f.wide / 2, r: f.x + f.wide / 2, t: f.y + f.art, b: f.y + f.high }, ...nodes.map((n) => ({ l: n.x - n.wide / 2, r: n.x + n.wide / 2, t: n.y, b: n.y + n.high }))]
  for (const e of edges) { const [a, , , b] = e.c; e.beside = Math.abs(a[0] - b[0]) < 2 && Math.abs(a[1] - b[1]) < (small ? 44 : 70) }
  const TRY = [0.42, 0.35, 0.28, 0.58, 0.21, 0.65, 0.14, 0.72, 0.8, 0.88]
  const clear = (v) => v.l >= 0 && v.r <= w && !full.some((o) => v.l < o.r && o.l < v.r && v.t < o.b && o.t < v.b)
  const dots = new Map(edges.map((e) => [e, Array.from({ length: 41 }, (_, i) => along(e.c, i / 40))]))
  if (!plain) for (const e of edges.toSorted((a, b) => b.beside - a.beside)) {
    const at = (t) => { const [x, y] = along(e.c, t), l = e.beside ? x + 8 : x - e.verb / 2; return { l, r: l + e.verb, t: y - 11, b: y + 11 } }
    // Best of all is a place that no other line runs through.
    const alone = (t) => { const v = at(t); return clear(v) && !edges.some((o) => o !== e && dots.get(o).some(([x, y]) => x > v.l && x < v.r && y > v.t && y < v.b)) }
    if (!e.beside) e.t = [e.t, ...TRY].find(alone) ?? [e.t, ...TRY].find((t) => clear(at(t))) ?? e.t
    full.push(at(e.t))
  }
  // The whole sentence, shown while a line is pointed at, stays on the map and off the names where it can.
  if (says) for (const e of edges) {
    const at = (t) => { const [x, y] = along(e.c, t), c = Math.max(e.says / 2, Math.min(w - e.says / 2, x)); return { x: c, y, l: c - e.says / 2, r: c + e.says / 2, t: y - 15, b: y + 15 } }
    const v = at([0.5, ...TRY].find((t) => clear(at(t))) ?? 0.5); e.at = [v.x, v.y]
  }
  return { focus, nodes, edges, need, size }
}
export const along = (c, t) => [0, 1].map((i) => (1 - t) ** 3 * c[0][i] + 3 * t * (1 - t) ** 2 * c[1][i] + 3 * t * t * (1 - t) * c[2][i] + t ** 3 * c[3][i])

// ---- What one piece of evidence says
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December'
const NAMES = MONTHS.split('|')
const day = (d) => (/^\d{4}-\d\d$/.test(d ?? '') ? `${NAMES[d.slice(5) - 1]} ${d.slice(0, 4)}` : /^\d{4}-\d\d-\d\d$/.test(d ?? '') ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : d?.replace(/^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/, '$2 $1, $3') || null)
// When it happened, if the words say so, kept apart from when it was published.
export function whenOf(e) {
  if (!e.quote) return { event: e.cited[0]?.publisher === 'Wikidata' ? null : day(e.date ?? e.cited[0]?.date), published: null }
  // With two dates in a sentence, only one at its start is surely the date of the event.
  const all = [...e.quote.matchAll(new RegExp(`\\b(?:${MONTHS})(?: \\d{1,2},?)? \\d{4}\\b|\\b(?:in|In) (?:early |late |mid-)?((?:19|20)\\d\\d)\\b`, 'g'))], m = all.length === 1 || all[0]?.index < 5 ? all[0] : null
  return { event: m ? (m[1] ? m[0].replace(/^\w+ /, '') : m[0]) : null, published: day(e.cited[0]?.date) }
}
export const sourcesOf = (e) => [
  ...e.cited.filter((c, i) => e.cited.findIndex((d) => d.url === c.url) === i).map((c) => ({ name: (c.publisher || new URL(c.url).hostname).replace(/^www\./, ''), title: c.title, date: e.quote || e.date ? day(c.date) : null, url: c.url, gives: c.gives ?? null })),
  ...(e.quote ? [{ name: `Wikipedia: ${e.page}`, title: 'The version quoted here', date: null, url: e.pageUrl }] : []),
]

// Money, only where the sentence states it plainly about one round. Anything unclear is left out.
const SUM = '(?:US|C|A)?([$€£¥])\\s?(\\d[\\d,.]*)[ -]?(billion|million|trillion|[BMT]\\b)'
const LETTER = { billion: 'B', million: 'M', trillion: 'T' }
const show = (m, i) => `${m[0].match(/\b(?:over|more than|about|around|roughly|approximately|nearly)\b(?=[^$€£¥]*[$€£¥]\s?[\d,.]+[ -]?\w+$)/)?.[0].concat(' ') ?? ''}${m[i]}${m[i + 1].replace(/[.,]$/, '')}${LETTER[m[i + 2]] ?? m[i + 2]}`
const VAGUE = /\b(?:up to|commit\w*|cumulative|as of|total funding of|in total|to date|combined|secondary|tender|option|loan|debt|credit|plans?|planned|expected|talks|annuali[sz]ed|revenue|acqui\w+|total funding|in funding rounds|rounds)\b/i
// One investor's own money, a running total since a company began, or a sum split into parts: none of these is a round's total.
const OWN = /\b(?:investment of|(?:billion|million) investment|in investment from)\b|\bBy [\w ]*\d{4}, [\w ]+ had raised\b|\([$€£¥][^)]* in a /
export function figuresOf(e, investor) {
  if (e.type !== 'investment') return null
  if (!e.quote) { const m = e.note.match(/, (.*?): (.+)$/) ?? e.note.match(/, (.*)$/); return m && !/^Listed/.test(e.note) ? { round: m[1], total: null, valuation: null, share: m[2] ?? null } : null }
  // "bringing its total funding to $83.3 million" is not this round.
  const q = e.quote.replace(new RegExp(`,? (?:and )?(?:bringing|bring|for a total|raising its total)[^.;]*`, 'g'), ''), all = [...q.matchAll(new RegExp(SUM, 'g'))]
  if (!all.length || VAGUE.test(q)) return null
  const mixed = OWN.test(q)
  const worth = [...q.matchAll(new RegExp(`(?:valuation (?:of|at|to|was)|valued (?:the \\w+ |it )?at|valuing (?:the \\w+ |it |\\w+ )?at|at (?:a|an))(?: (?:over|about|around|roughly|approximately|more than|nearly|post-money|valuation|of|reported|a))*\\s${SUM}(?! (?:Series|round|raise|investment|funding))`, 'g'))]
  const before = [...q.matchAll(new RegExp(`${SUM}(?: post-money)? valuation`, 'g'))], values = [...new Set([...worth, ...before].map((m) => show(m, 1)))]
  const own = investor.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const part = q.match(new RegExp(`(?:${own}) \\(${SUM}\\)`)) ?? q.match(new RegExp(`(?:${own}) (?:has |had |also |then )*invested ${SUM}(?! (?:round|Series))`))
  const total = [...q.matchAll(new RegExp(`\\b(?:raised|raise|raising|completed|closed|secured|announced|received|led)\\b(?! by)[^$€£¥.;()]{0,40}?${SUM}(?! (?:valuation|post-money))`, 'g'))].map((m) => show(m, 1))
  const share = part ? show(part, 1) : null, totals = mixed ? [] : [...new Set(total)].filter((x) => x !== share && !values.includes(x))
  // Two different sums raised in one sentence means two rounds.
  if (totals.length > 1 || values.length > 1 || (!totals.length && !share)) return null
  const round = q.match(/\b(?:pre-seed|seed|Series [A-Z]\+*\d?)(?= |,|\.)/i)?.[0] ?? null
  return { round: round && round[0].toUpperCase() + round.slice(1), total: totals[0] ?? null, valuation: totals.length ? values[0] ?? null : null, share }
}

// ---- One investor's records, read together
// "October 2, 2024" becomes 20241002, so dates can be put in order, and "Oct 2024" where there is little room.
const parts = (text) => ({ y: +(text?.match(/\b(?:19|20)\d\d\b/)?.[0] ?? 0), m: NAMES.findIndex((n) => text?.includes(n)) + 1, d: +(text?.match(/\b(\d{1,2}),/)?.[1] ?? 0) })
export const briefDate = (text) => { const { y, m } = parts(text); return y ? (m ? `${NAMES[m - 1].slice(0, 3)} ${y}` : `${y}`) : null }
export const yearOf = (text) => parts(text).y || null
const SUMS = new RegExp(SUM)
// Everything the page says about one record, worked out once.
export function readRecord(e, names) {
  const figures = figuresOf(e, names), when = whenOf(e), text = when.event ?? when.published, { y, m, d } = parts(text)
  const words = e.quote ?? e.note ?? ''
  // "Closed" needs a source that says so. Otherwise the most we claim is that it was announced.
  const closed = !e.stage && !e.reported && !!figures && (e.quote ? /\b(?:completed|closed) (?:a|an|its|the)\b[^;]*?(?:round|raise|funding)/i.test(words) : /\bclosed\b/i.test(words))
  const stage = closed ? 'Closed' : e.stage === 'announced' || (e.type === 'investment' && e.quote && /\bannounced\b[^;]{0,60}?(?:rais|round|fund|invest)/i.test(words)) ? 'Announced' : null
  const round = figures?.round && !/closed/i.test(figures.round) ? figures.round : null
  // No figure in the source, a figure we could not read safely, and a round with the part left out are three different things.
  const share = figures?.share ?? (figures ? 'Undisclosed' : SUMS.test(words) ? 'See the passage' : 'Not stated')
  return { e, key: recordKey(e), figures, when, date: text, dated: !!when.event, brief: briefDate(text), year: y || null, order: y * 10000 + m * 100 + d, stage, round, share,
    what: e.type !== 'investment' ? null : [round, stage].filter(Boolean).join(', ').replace(/, A/, ', a').replace(/, C/, ', c') || (figures ? 'Funding round' : 'Investment mentioned') }
}
export function readLink(atlas, evidence, link) {
  const c = atlas.byId.get(link.from)
  return recordsOf(evidence, link).map((e) => readRecord(e, [c.name, ...c.names])).sort((a, b) => b.order - a.order)
}
// What opens first: the latest round that is confirmed, then the latest confirmed record, then press reports.
export function firstOf(list) {
  if (list[0]?.e.type !== 'investment') return null
  const rank = (r) => (r.e.reported ? 0 : 4) + (r.figures ? 2 : 0) + (r.dated ? 1 : 0)
  return list.toSorted((a, b) => rank(b) - rank(a) || b.order - a.order)[0]
}
// Records of one contribution are counted once. Two that only look alike are flagged, never merged and never added up.
const sums = (r) => [r.figures?.share, r.figures?.total].filter(Boolean)
const alike = (a, b) => a.e.cited.some((c) => c.publisher !== 'Wikidata' && b.e.cited.some((d) => d.url === c.url)) || (a.year === b.year && sums(a).some((s) => sums(b).includes(s)))
export function sameAs(list, record) {
  const id = record.e.roundId, rest = list.filter((r) => r !== record)
  if (record.e.type !== 'investment') return { same: [], unsure: [] }
  return { same: rest.filter((r) => id && r.e.roundId === id), unsure: rest.filter((r) => !(id && r.e.roundId) && !(r.round && record.round && r.round !== record.round) && alike(r, record)) }
}
export { TIES, otherEnd }
