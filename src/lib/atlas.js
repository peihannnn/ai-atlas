// Lookups over the generated database. No browser code, so tests can use it.
// The four kinds of tie. The company page and the map use the same names.
const BUSINESS = ['partnership', 'supply', 'acquisition', 'ownership'], OTHER = ['people', 'rival', 'legal']
export const TIES = [
  { id: 'funded', name: 'Funded by', note: 'Investors found in our sources. This is not a full list.', money: true },
  { id: 'backs', name: 'Invests in', note: 'Companies here that it put money into.', money: true },
  { id: 'business', name: 'Business ties', note: 'Partners, suppliers, customers, owners and acquisitions.' },
  { id: 'other', name: 'Other ties', note: 'Shared people, rivals and lawsuits.' },
]
export const tieOf = (link, id) => (link.type === 'investment' ? (link.to === id ? 'funded' : 'backs') : BUSINESS.includes(link.type) ? 'business' : 'other')
export const LENSES = [
  { id: 'all', name: 'All ties', types: null },
  { id: 'money', name: 'Investments', types: ['investment'] },
  { id: 'business', name: 'Business ties', types: BUSINESS },
  { id: 'other', name: 'Other ties', types: OTHER },
]

// Colour is never the only cue: every category also has an icon and a written name.
export const GROUPS = {
  'Model labs': '#b8432f', 'Big tech': '#2457a8', 'Chips & hardware': '#0b7f72', 'Cloud & data': '#4b8fc9',
  Applications: '#c26a1b', 'Robotics & vehicles': '#6b8e23', Investors: '#7a4a8c', 'Other AI': '#77736a',
}

// The small marks next to names, one per category, on a 12 x 12 grid.
export const SHAPES = { 'Model labs': 'M1 1h10v10H1z', 'Big tech': 'M6 0l6 11H0z', 'Chips & hardware': 'M6 0l6 6-6 6-6-6z', 'Cloud & data': 'M6 1a5 5 0 1 0 .01 0z', Investors: 'M6 0a6 6 0 1 0 .01 0zM6 3.500a2.500 2.500 0 1 1-.01 0z', Applications: 'M3 1h6l3 5-3 5H3L0 6z', 'Robotics & vehicles': 'M0 1h12L6 12z', 'Other AI': 'M4 0h4v4h4v4H8v4H4V8H0V4h4z' }

// Which side of a company's page a link belongs on.
const TWO_WAY = new Set(['partnership', 'rival', 'legal'])
export const sideOf = (link, id) => (TWO_WAY.has(link.type) ? 'beside' : link.to !== id ? 'out' : link.type === 'investment' ? 'investors' : 'in')

const KIND = { investment: 'Investment', acquisition: 'Acquisition', ownership: 'Ownership', supply: 'Chips and cloud', people: 'Shared people', partnership: 'Partnership', rival: 'Rivals', legal: 'Lawsuit' }
export const kindOf = (link) => KIND[link.type]

// A plain sentence for each kind of link, read from one company to the other.
const SAYS = {
  investment: (a, b) => `${a} invested in ${b}`,
  acquisition: (a, b) => `${a} acquired or agreed to acquire ${b}`,
  ownership: (a, b) => `${b} is, or was, part of ${a}`,
  supply: (a, b) => `${a} has supplied technology to ${b}`,
  people: (a, b) => `People from ${a} founded or joined ${b}`,
  partnership: (a, b) => `${a} and ${b} have worked together`,
  rival: (a, b) => `${a} and ${b} have competed`,
  legal: (a, b) => `${a} and ${b} have been in a legal dispute`,
}

export function buildAtlas({ stats, companies, links, series, rounds }) {
  const byId = new Map(companies.map((c) => [c.id, c]))
  const linksOf = new Map(companies.map((c) => [c.id, []]))
  for (const l of links) { linksOf.get(l.from).push(l); linksOf.get(l.to).push(l) }
  return { stats, companies, links, series, rounds, byId, linksOf }
}

export const otherEnd = (link, id) => (link.from === id ? link.to : link.from)
export const describe = (atlas, l) => SAYS[l.type](atlas.byId.get(l.from).name, atlas.byId.get(l.to).name)

export function visibleLinks(atlas, { lens = 'all', region = 'All' } = {}) {
  const types = LENSES.find((l) => l.id === lens)?.types
  const inRegion = (id) => region === 'All' || atlas.byId.get(id).region === region
  return atlas.links.filter((l) => (!types || types.includes(l.type)) && (inRegion(l.from) || inRegion(l.to)))
}

// One company's links, grouped by the company at the other end, strongest first.
export function neighbours(atlas, id, links = atlas.linksOf.get(id)) {
  const groups = new Map()
  for (const l of links) {
    if (l.from !== id && l.to !== id) continue
    const other = otherEnd(l, id)
    if (!groups.has(other)) groups.set(other, { company: atlas.byId.get(other), links: [], count: 0 })
    const g = groups.get(other)
    g.links.push(l)
    g.count += l.evidence.length
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.company.degree - a.company.degree || a.company.name.localeCompare(b.company.name))
}

// The shortest chain between two companies. Between equally short chains it
// prefers links with more evidence.
export function findPath(atlas, start, end) {
  if (start === end || !atlas.byId.has(start) || !atlas.byId.has(end)) return null
  const best = new Map([[start, { cost: 0, via: null }]])
  const open = new Set([start])
  while (open.size) {
    const id = [...open].reduce((a, b) => (best.get(a).cost <= best.get(b).cost ? a : b))
    open.delete(id)
    if (id === end) break
    for (const n of neighbours(atlas, id)) {
      const cost = best.get(id).cost + 1 + 0.1 / n.count
      if (cost < (best.get(n.company.id)?.cost ?? Infinity)) { best.set(n.company.id, { cost, via: { id, links: n.links } }); open.add(n.company.id) }
    }
  }
  if (!best.has(end)) return null
  const steps = []
  for (let id = end; id !== start; id = best.get(id).via.id) steps.unshift({ from: best.get(id).via.id, to: id, links: best.get(id).via.links })
  return steps
}

// Other names people type: Chinese names, and products better known than their makers.
const ALIASES = {
  'moonshot-ai-kimi': ['月之暗面'], deepseek: ['深度求索'], 'zhipu-z-ai': ['智谱', '智谱AI', 'GLM'], minimax: ['稀宇科技'], stepfun: ['阶跃星辰'], baichuan: ['百川智能'],
  alibaba: ['阿里巴巴', 'Qwen', '通义千问'], tencent: ['腾讯'], baidu: ['百度', 'Ernie'], bytedance: ['字节跳动', 'Doubao', '豆包'], huawei: ['华为'], xiaomi: ['小米'], hongshan: ['红杉中国'],
  openai: ['ChatGPT', 'GPT', 'Sora'], anthropic: ['Claude'], google: ['Gemini'], microsoft: ['Copilot'], 'xai-spacexsi': ['Grok'], meta: ['Llama'],
}
// "Open AI", "open-ai" and "OpenAI" are the same search.
const plain = (s) => s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
export function search(atlas, query, limit = 8) {
  const q = plain(query)
  if (!q) return []
  const score = (c) => {
    const names = [c.name, ...c.names, ...(ALIASES[c.id] ?? [])].map(plain)
    return names.some((n) => n === q) ? 3 : names.some((n) => n.startsWith(q)) ? 2 : names.some((n) => n.includes(q)) ? 1 : 0
  }
  return atlas.companies.map((c) => [score(c), c]).filter(([s]) => s).sort((a, b) => b[0] - a[0] || b[1].degree - a[1].degree).slice(0, limit).map(([, c]) => c)
}

// Splits a quote so the two companies' names can be highlighted.
export function markNames(quote, companies) {
  const names = companies.flatMap((c) => [c.name.replace(/ \(.*/, ''), ...c.names]).filter((n) => n.length > 1).sort((a, b) => b.length - a.length)
  const re = new RegExp(`(?<![\\w-])(${[...new Set(names)].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?!\\w)`, 'g')
  return quote.split(re).map((text, i) => ({ text, name: i % 2 === 1 })).filter((p) => p.text)
}

const time = (s) => { const t = Date.parse(s); return Number.isNaN(t) ? null : t }
export function evidenceDate(e) {
  const t = time(e.date) ?? e.cited.map((c) => time(c.date)).find(Boolean) ?? (e.year ? Date.UTC(e.year, 0, 1) : 0)
  return t > Date.now() ? 0 : t
}

export function money(v) {
  if (v >= 1e12) return `$${+(v / 1e12).toFixed(2)}T`
  if (v >= 1e9) return `$${+(v / 1e9).toFixed(1)}B`
  return `$${Math.round(v / 1e6)}M`
}

// Companies that invested in the most others.
export function topInvestors(atlas, limit = 15) {
  const n = new Map()
  for (const l of atlas.links) if (l.type === 'investment') n.set(l.from, (n.get(l.from) ?? 0) + 1)
  return [...n].map(([id, value]) => ({ company: atlas.byId.get(id), value })).sort((a, b) => b.value - a.value || a.company.name.localeCompare(b.company.name)).slice(0, limit)
}

// One company in brief: how many links of each kind, and one good example.
export function summary(atlas, evidence, id) {
  const list = neighbours(atlas, id), company = atlas.byId.get(id)
  const best = (l) => l.evidence.map((i) => evidence[i]).toSorted((a, b) => !!b.quote - !!a.quote || evidenceDate(b) - evidenceDate(a))[0]
  const ties = list.flatMap((n) => n.links.map((link) => ({ link, other: n.company, item: best(link) })))
  const funds = list.filter((n) => n.links.some((l) => l.type === 'investment')).length
  return { company, funds, other: list.length - funds, tie: ties.find((t) => t.item.quote && t.item.cited.length) ?? ties[0] }
}
