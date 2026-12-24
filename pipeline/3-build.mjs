// Step 3: apply the review, merge every source, lay out the map, write the
// two files the site loads.
import fs from 'node:fs'
import { csvParse } from 'd3-dsv'
import { wordRegex } from './classify.mjs'
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
const text = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8')
const json = (p) => JSON.parse(text(p))
const { companies: found, evidence: raw, sentences } = json('./cache/evidence.json')
const { facts, labels } = json('./cache/wikidata.json')
const { rejected, fixed, notInvestors, rounds: sameRound } = json('./corrections.json')
const labelOf = (q) => labels[q]?.label ?? facts[q]?.label ?? null

const EUROPE = new Set(['United Kingdom', 'France', 'Germany', 'Netherlands', 'Kingdom of the Netherlands', 'Sweden', 'Norway', 'Denmark', 'Finland', 'Spain', 'Italy', 'Poland', 'Switzerland', 'Belgium', 'Austria', 'Ireland', 'Estonia', 'Czech Republic', 'Ukraine', 'Portugal', 'Luxembourg', 'Romania', 'Greece'])
const regionOf = (c) => (!c ? 'Unknown' : c === 'United States' ? 'US' : /China|Hong Kong/.test(c) ? 'China' : EUROPE.has(c) ? 'Europe' : 'Elsewhere')
// Many records have no country, but the description says "American company".
const SAYS = [[/\bAmerican\b|United States|California|\bUS\b/, 'United States'], [/\bChinese\b|\bChina\b/, 'China'], [/\bBritish\b|\bUK\b|London/, 'United Kingdom'], [/\bFrench\b/, 'France'], [/\bGerman\b/, 'Germany'], [/\bIsraeli?\b/, 'Israel'], [/\bCanad/, 'Canada'], [/\bIndian?\b/, 'India'], [/\bJapan/, 'Japan'], [/\bKorean?\b/, 'South Korea'], [/\bSwed/, 'Sweden'], [/\bSwiss\b/, 'Switzerland'], [/\bDutch\b/, 'Netherlands'], [/Singapore/, 'Singapore'], [/Emirat|Abu Dhabi/, 'United Arab Emirates'], [/Saudi/, 'Saudi Arabia'], [/\bNorweg/, 'Norway']]
const articles = json('./cache/articles.json')
function countryFromText(c) {
  const intro = (articles[c.title]?.text ?? '').replace(/\{\{[\s\S]*?\n\}\}/g, '').match(/'''[\s\S]{0,350}/)?.[0] ?? ''
  for (const t of [facts[c.qid]?.description ?? '', intro]) { const hit = SAYS.map(([r, n]) => [t.search(r), n]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0])[0]; if (hit) return hit[1] }
  return null
}
const COUNTRY = { "People's Republic of China": 'China', 'Kingdom of the Netherlands': 'Netherlands' }
const byId = new Map(found.map((c) => {
  const f = facts[c.qid], claim = (p) => f?.claims[p] ?? []
  const country = labelOf(claim('P17')[0]) ?? labelOf(labels[claim('P159')[0]]?.country) ?? countryFromText(c)
  return [c.id, {
    id: c.id, name: c.name, group: c.group, names: c.names, description: f?.description ?? null,
    country: COUNTRY[country] ?? country, region: regionOf(country), city: labelOf(claim('P159')[0]),
    founded: claim('P571')[0]?.match(/\d{4}/)?.[0] ?? null, founders: claim('P112').map(labelOf).filter(Boolean),
    wiki: `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(c.title.replace(/ /g, '_'))}&oldid=${c.revid}`,
  }]
}))

// 1. Reviewed quotes.
const evidence = [], seen = new Set()
for (const e of raw) {
  if (rejected[e.key] || seen.has(e.key)) continue
  seen.add(e.key)
  const fix = fixed[e.key] ?? {}
  const [from, to] = fix.flip ? [e.to, e.from] : [e.from, e.to]
  const cited = e.cited.filter((c) => /^https?:\/\//.test(c.url)).map((c) => ({ url: c.url, title: c.title, publisher: c.publisher, date: c.date }))
  const round = sameRound[e.key]
  evidence.push({ type: fix.type ?? e.type, from, to, year: e.year, reported: e.reported, quote: e.quote, cited, ...(round && { roundId: round.id }), ...(round?.stage && { stage: round.stage }),
    page: e.article, pageUrl: `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(e.article.replace(/ /g, '_'))}&oldid=${e.revid}` })
}
const reviewed = evidence.length

// 2. Funding rows checked by hand in version 1. They have a source but no quote.
const SAME = { xai: 'xai-spacexsi', moonshot: 'moonshot-ai-kimi', zhipu: 'zhipu-z-ai', mistral: 'mistral-ai', 'andreessen-horowitz': 'andreessen-horowitz', fidelity: 'fidelity-investments', 'd-e-shaw-ventures': 'd-e-shaw-co', coatue: 'coatue-management', dragoneer: 'dragoneer-investment-group', altimeter: 'altimeter-capital', iconiq: 'iconiq-capital', ivp: 'institutional-venture-partners', lightspeed: 'lightspeed-venture-partners', hillhouse: 'hillhouse-investment', micron: 'micron-technology', temasek: 'temasek', 'jane-street': 'jane-street-capital' }
const known = new Map()
for (const c of byId.values()) for (const n of [c.name, ...c.names]) known.set(n.toLowerCase(), c.id)
const manualNames = new Map(csvParse(text('./manual/funders.csv')).map((f) => [f.id, f.name]))
const resolve = (id) => {
  if (byId.has(id)) return id
  if (byId.has(SAME[id])) return SAME[id]
  const name = manualNames.get(id)
  if (known.has(name?.toLowerCase())) return known.get(name.toLowerCase())
  if (!name) throw new Error(`Unknown id in manual data: ${id}`)
  byId.set(id, { id, name, group: 'Investors', names: [name], description: null, country: null, region: 'Unknown', city: null, founded: null, founders: [], wiki: null })
  return id
}
const TYPE = { funding: 'investment' }
for (const t of csvParse(text('./manual/ties.csv'))) {
  const role = t.type === 'funding' ? `${t.role}, ${t.round}${t.amount ? `: ${t.amount}` : ''}` : t.role
  const to = resolve(t.to), cite = (url, date) => ({ url, title: '', publisher: new URL(url).hostname.replace(/^www\./, ''), date })
  // When one report gives the amount and another says the round closed, both are kept, each with its own date.
  const cited = t.closing_source ? [{ ...cite(t.source, t.source_date), gives: 'the amount' }, { ...cite(t.closing_source, t.date), gives: 'the closing' }] : [cite(t.source, t.date)]
  evidence.push({ type: TYPE[t.type] ?? t.type, from: resolve(t.from), to, year: +t.date.slice(0, 4) || null, reported: t.status === 'reported', note: role, cited, ...(t.closing_source && { date: t.date }), ...(t.type === 'funding' && t.date && { roundId: `${to}/${t.round.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` }) })
}
const manual = evidence.length - reviewed

// Step 2 misses investors that have no Wikipedia article, or that come late in a long list. Find them in the quotes it kept.
const investors = [...byId.values()].filter((c) => c.group === 'Investors' && c.name.length > 3), articled = new Set(found.map((f) => f.id))
const funded = new Set(evidence.filter((e) => e.type === 'investment').map((e) => `${e.from}|${e.to}`))
const named = new Set(evidence.map((e) => `${e.from}|${e.to}|${e.quote}`))
for (const e of evidence.slice(0, reviewed)) for (const c of investors) {
  const key = `${c.id}|${e.to}|${e.quote}`
  if (e.type !== 'investment' || c.id === e.to || named.has(key) || (articled.has(c.id) && funded.has(`${c.id}|${e.to}`)) || notInvestors[`${c.id}|${e.to}`] || !wordRegex(c.name).test(e.quote)) continue
  named.add(key); evidence.push({ ...e, from: c.id })
}
const quotes = evidence.filter((e) => e.quote).length

// 3. Wikidata's own records of funders and parent companies.
const byQid = new Map(found.map((c) => [c.qid, c.id]))
const add = (type, from, to, note, qid) => {
  if (from && to && from !== to) evidence.push({ type, from, to, year: null, reported: false, note, cited: [{ url: `https://www.wikidata.org/wiki/${qid}`, title: '', publisher: 'Wikidata', date: '' }] })
}
for (const c of found) {
  const f = facts[c.qid]?.claims; if (!f) continue
  for (const q of new Set(f.P8324)) add('investment', byQid.get(q), c.id, 'Listed as a funder', c.qid)
  for (const q of new Set(f.P749)) add('ownership', byQid.get(q), c.id, 'Listed as the parent company', c.qid)
}
console.log(`${reviewed} reviewed quotes, ${quotes - reviewed} more investors named in them + ${manual} hand-checked rows + ${evidence.length - quotes - manual} Wikidata records`)

// One line per pair and type, however many pieces of evidence support it.
const TWO_WAY = new Set(['partnership', 'rival', 'legal'])
const links = new Map()
evidence.forEach((e, i) => {
  if (TWO_WAY.has(e.type) && e.from > e.to) [e.from, e.to] = [e.to, e.from]
  const key = `${e.type}|${e.from}|${e.to}`
  if (!links.has(key)) links.set(key, { type: e.type, from: e.from, to: e.to, evidence: [] })
  links.get(key).evidence.push(i)
})

// Epoch AI: valuations and revenue over time.
const EPOCH = { OpenAI: 'openai', Anthropic: 'anthropic', xAI: 'xai-spacexsi', 'Mistral AI': 'mistral-ai', Cohere: 'cohere', DeepSeek: 'deepseek', 'Moonshot AI': 'moonshot-ai-kimi', MiniMax: 'minimax', 'Z.ai (Zhipu)': 'zhipu-z-ai' }
const series = {}
const src = (r) => [r['Source 1'], r['Source 2']].map((u) => u?.trim()).find((u) => /^https?:/.test(u)) ?? null
const usable = (r) => EPOCH[r.Company] && r.Confidence !== 'Uncertain' && !/true|yes|checked/i.test(r['Exclude from graph view'] ?? '') && src(r)
for (const r of csvParse(text('./cache/epoch_funding_rounds.csv'))) {
  if (!usable(r) || r.Status !== 'Closed' || !r['Close date'] || !+r['Valuation (post-money)']) continue
  ;((series[EPOCH[r.Company]] ??= {}).valuation ??= []).push({ date: r['Close date'], value: +r['Valuation (post-money)'], raised: +r['Funding (equity)'] || null, name: r.Id, source: src(r) })
}
for (const r of csvParse(text('./cache/epoch_revenue_reports.csv'))) {
  if (!usable(r) || !/Full company/i.test(r.Scope || 'Full company') || !+r['Annualized revenue (USD)'] || !r.Date) continue
  ;((series[EPOCH[r.Company]] ??= {}).revenue ??= []).push({ date: r.Date, value: +r['Annualized revenue (USD)'], source: src(r) })
}
for (const s of Object.values(series)) for (const k of Object.keys(s)) s[k].sort((a, b) => a.date.localeCompare(b.date))
const rounds = Object.fromEntries(csvParse(text('./manual/rounds.csv')).map(({ id, ...r }) => [id, r]))

// Fixed map positions, worked out once so every visitor sees the same map.
const linked = [...links.values()]
const partners = new Map()
for (const l of linked) for (const [a, b] of [[l.from, l.to], [l.to, l.from]]) partners.set(a, (partners.get(a) ?? new Set()).add(b))
const nodes = [...partners.keys()].sort().map((id) => ({ id, degree: partners.get(id).size }))
const radius = (d) => 3 + Math.sqrt(d) * 1.9
// Each category has its own area of the map; links pull companies towards each other.
const HOME = { 'Model labs': [0, 0], Investors: [-520, 60], 'Big tech': [380, -240], 'Chips & hardware': [560, 40], 'Cloud & data': [380, 300], Applications: [-40, 400], 'Robotics & vehicles': [-330, -370], 'Other AI': [40, -380] }
forceSimulation(nodes)
  .force('link', forceLink(linked.map((l) => ({ source: l.from, target: l.to }))).id((d) => d.id).distance(46).strength((l) => 0.12 / Math.min(l.source.degree, l.target.degree)))
  .force('charge', forceManyBody().strength((d) => -50 - d.degree * 5))
  .force('x', forceX((d) => HOME[byId.get(d.id).group][0]).strength(0.22)).force('y', forceY((d) => HOME[byId.get(d.id).group][1]).strength(0.22))
  .force('collide', forceCollide((d) => radius(d.degree) + 5)).stop().tick(500)
for (const n of nodes) Object.assign(byId.get(n.id), { x: Math.round(n.x), y: Math.round(n.y), degree: n.degree })

const errors = []
for (const e of evidence) {
  if (!byId.has(e.from) || !byId.has(e.to)) errors.push(`Unknown company: ${e.from} / ${e.to}`)
  if (!e.quote && !e.cited.length) errors.push(`No evidence: ${e.from} / ${e.to}`)
  if (e.quote && !e.pageUrl) errors.push(`Quote without a page: ${e.quote.slice(0, 60)}`)
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
const companies = [...byId.values()].map((c) => ({ ...c, degree: c.degree ?? 0 }))
const stats = { companies: companies.length, linked: nodes.length, pairs: new Set(linked.map((l) => [l.from, l.to].sort().join('|'))).size, evidence: evidence.length, quotes, kept: reviewed, named: quotes - reviewed, manual: evidence.length - quotes, sentences, reviewed: raw.length, rejected: Object.keys(rejected).length, relabelled: Object.keys(fixed).length, collected: '2026-12-22' }
const out = (f, d) => { fs.writeFileSync(new URL(`../public/data/${f}`, import.meta.url), JSON.stringify(d)); return `${f} ${(JSON.stringify(d).length / 1024).toFixed(0)} KB` }
console.log(out('atlas.json', { stats, companies, links: linked, series, rounds }), '|', out('evidence.json', evidence))
console.log(stats)
const by = {}; for (const l of linked) by[l.type] = (by[l.type] ?? 0) + 1; console.log(by)
console.log('Most connected:', nodes.sort((a, b) => b.degree - a.degree).slice(0, 14).map((n) => `${n.id} ${n.degree}`).join(', '))
console.log('Regions:', companies.reduce((o, c) => ({ ...o, [c.region]: (o[c.region] ?? 0) + 1 }), {}))
for (const [id, s] of Object.entries(series)) console.log(id, 'valuations', s.valuation?.length ?? 0, 'latest', s.valuation?.at(-1)?.date, s.valuation?.at(-1)?.value / 1e9, '| revenue', s.revenue?.length ?? 0, s.revenue?.at(-1)?.date, s.revenue?.at(-1)?.value / 1e9)
