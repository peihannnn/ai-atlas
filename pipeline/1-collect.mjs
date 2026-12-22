// Step 1: collect the raw material and cache it.
// Wikipedia allows 50 articles per request, so we ask for big batches, one at a
// time, instead of hundreds of small requests.
import fs from 'node:fs'
const CACHE = new URL('./cache/', import.meta.url)
fs.mkdirSync(CACHE, { recursive: true })
const seeds = JSON.parse(fs.readFileSync(new URL('./seeds.json', import.meta.url)))
const headers = { 'User-Agent': 'ai-atlas-research/0.2 (non-commercial open data project)' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))
const save = (name, data) => fs.writeFileSync(new URL(name, CACHE), JSON.stringify(data))

async function get(url, params) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { method: 'POST', headers, body: new URLSearchParams({ format: 'json', formatversion: 2, ...params }) })
    const text = await res.text()
    if (res.ok && text.startsWith('{')) { await sleep(400); return JSON.parse(text) }
    await sleep(Number(res.headers.get('retry-after') || 0) * 1000 || 3000 * (attempt + 1))
  }
  throw new Error(`Gave up on ${url}`)
}
const wiki = (p) => get('https://en.wikipedia.org/w/api.php', { action: 'query', ...p })
const wikidata = (p) => get('https://www.wikidata.org/w/api.php', { action: 'wbgetentities', languages: 'en', ...p })

// Which articles? Everything in the AI company categories, plus the seed list.
const titles = new Map()
for (const [group, list] of Object.entries(seeds.extra)) for (const t of list) titles.set(t, group)
const queue = seeds.categories.map((c) => [`Category:${c}`, 0])
const visited = new Set()
while (queue.length && visited.size < 45) {
  const [cat, depth] = queue.shift()
  if (visited.has(cat)) continue
  visited.add(cat)
  let next = {}
  do {
    const j = await wiki({ list: 'categorymembers', cmtitle: cat, cmlimit: 500, ...next })
    for (const m of j.query?.categorymembers ?? []) {
      if (m.ns === 0 && !titles.has(m.title)) titles.set(m.title, null)
      if (m.ns === 14 && depth < 1) queue.push([m.title, depth + 1])
    }
    next = j.continue
  } while (next)
}
console.log(`${titles.size} candidate titles from ${visited.size} categories and the seed list`)

const articles = {}
const missing = []
for (const batch of chunk([...titles.keys()], 50)) {
  let next = {}
  do {
    const j = await wiki({ titles: batch.join('|'), redirects: 1, prop: 'revisions|pageprops', rvprop: 'ids|timestamp|content', rvslots: 'main', ppprop: 'wikibase_item|disambiguation', ...next })
    const from = new Map()
    for (const r of [...(j.query.normalized ?? []), ...(j.query.redirects ?? [])]) from.set(r.to, [...(from.get(r.to) ?? []), r.from])
    for (const p of j.query.pages) {
      if (p.missing) { missing.push(p.title); continue }
      const a = (articles[p.title] ??= { title: p.title, group: null, asked: [p.title] })
      a.asked.push(...(from.get(p.title) ?? []))
      a.group ??= a.asked.map((t) => titles.get(t)).find(Boolean) ?? null
      a.qid ??= p.pageprops?.wikibase_item
      if (p.pageprops && 'disambiguation' in p.pageprops) a.disambiguation = true
      if (p.revisions) Object.assign(a, { revid: p.revisions[0].revid, timestamp: p.revisions[0].timestamp, text: p.revisions[0].slots.main.content })
    }
    next = j.continue
  } while (next)
}
save('articles.json', articles)
console.log(`${Object.keys(articles).length} articles; missing: ${missing.join(', ')}`)

// Structured facts for the same companies.
const PROPS = ['P31', 'P17', 'P159', 'P571', 'P112', 'P127', 'P749', 'P355', 'P8324', 'P452', 'P856']
const facts = {}
for (const batch of chunk(Object.values(articles).map((a) => a.qid).filter(Boolean), 50)) {
  const j = await wikidata({ ids: batch.join('|'), props: 'claims|labels|descriptions|aliases' })
  for (const [id, e] of Object.entries(j.entities)) {
    const claims = {}
    for (const p of PROPS) claims[p] = (e.claims?.[p] ?? []).filter((c) => c.rank !== 'deprecated' && !c.qualifiers?.P582).map((c) => c.mainsnak.datavalue?.value).map((v) => v?.id ?? v?.time ?? v).filter(Boolean)
    facts[id] = { label: e.labels?.en?.value, description: e.descriptions?.en?.value, aliases: (e.aliases?.en ?? []).map((x) => x.value), claims }
  }
}
const refs = [...new Set(Object.values(facts).flatMap((f) => PROPS.flatMap((p) => f.claims[p])).filter((v) => /^Q\d+$/.test(v) && !facts[v]))]
const labels = {}
for (const batch of chunk(refs, 50)) {
  const j = await wikidata({ ids: batch.join('|'), props: 'labels|claims' })
  for (const [id, e] of Object.entries(j.entities)) labels[id] = { label: e.labels?.en?.value, country: e.claims?.P17?.[0]?.mainsnak.datavalue?.value?.id, coord: e.claims?.P625?.[0]?.mainsnak.datavalue?.value }
}
save('wikidata.json', { facts, labels })
console.log(`${Object.keys(facts).length} Wikidata records, ${Object.keys(labels).length} linked labels`)

for (const f of ['funding_rounds', 'revenue_reports', 'compute_spend', 'staff_reports']) {
  const r = await fetch(`https://epoch.ai/data/ai_companies_${f}.csv`, { headers })
  if (!r.ok) throw new Error(`Epoch ${f}: ${r.status}`)
  fs.writeFileSync(new URL(`epoch_${f}.csv`, CACHE), await r.text())
}
console.log('Epoch AI tables saved')
