// Step 2: find every sentence that names two companies and says how they relate.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { toSentences } from './text.mjs'
import { classify, wordRegex } from './classify.mjs'
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)))
const articles = read('./cache/articles.json'), { facts, labels } = read('./cache/wikidata.json'), names = read('./names.json')
const labelOf = (q) => labels[q]?.label ?? facts[q]?.label

const COMPANY = /\b(business|company|enterprise|firm|corporation|startup|conglomerate|division|laborator|research institute|nonprofit|organization|developer|manufacturer|wealth fund|hedge fund|venture)\b/i
const NOT_COMPANY = /\b(model|software series|legal case|human|list article|disambiguation|film|video game$|university|building|occurrence|accident|language|protocol|proof|product)\b/i
const kinds = (a) => (facts[a.qid]?.claims.P31 ?? []).map(labelOf).filter(Boolean)
const keep = (a) => !names.drop.includes(a.title) && !a.disambiguation && !/^List of/.test(a.title) && a.text &&
  (a.group || (kinds(a).some((k) => COMPANY.test(k)) && !kinds(a).some((k) => NOT_COMPANY.test(k))))
export const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const bare = (t) => t.replace(/\s*\([^)]*\)$/, '').replace(/,? (?:Inc\.?|Corporation|Holdings|Ltd\.?|LLC)$/, '')

const companies = new Map()
for (const a of Object.values(articles).filter(keep)) {
  const home = names.merge[a.title] ?? a.title
  const root = articles[home] ?? a
  const name = names.rename[home] ?? bare(home)
  const id = slug(name)
  if (!companies.has(id)) companies.set(id, { id, name, title: home, qid: root.qid, group: root.group ?? 'Other AI', articles: [], names: new Set([name.replace(/ \(.*/, ''), bare(home), ...(names.alsoKnownAs[home] ?? [])]) })
  companies.get(id).articles.push(a)
}
const byTitle = new Map(), byName = new Map()
for (const c of companies.values()) {
  for (const a of c.articles) for (const t of a.asked) byTitle.set(t.toLowerCase(), c.id)
  for (const n of c.names) if (!byName.has(n)) byName.set(n, c.id)
}
const ordinary = new Set(names.linkOnly)
// A name counts anywhere if it can't be mistaken for an ordinary word.
const distinct = (n) => !ordinary.has(n) && (/[a-z][A-Z]|\d|\.|[A-Z]{3}/.test(n) || / /.test(n) || companies.get(byName.get(n)).group !== 'Other AI')
const allNames = [...byName.keys()].filter((n) => n.length > 2).sort((a, b) => b.length - a.length)
const regex = new Map(allNames.map((n) => [n, wordRegex(n)]))

// "Alphabet's investment company, CapitalG" and "a growth firm under Alphabet Inc." only say who owns the fund.
const OWNS_FUND = [/^'s (?:investment|venture|growth)[\w ]* (?:company|arm|fund|firm),/i, /\b(?:firm|arm|fund) (?:under|of|owned by) $/i]
function mentionsIn(text, linkedHere) {
  const found = names.notThese.flatMap((n) => [...text.matchAll(wordRegex(n))].map((m) => ({ id: null, start: m.index, end: m.index + n.length })))
  for (const n of allNames) {
    const id = byName.get(n)
    if (!distinct(n) && !linkedHere.has(id)) continue
    if (!text.includes(n)) continue
    for (const m of text.matchAll(regex.get(n))) {
      if (!found.some((f) => m.index < f.end && m.index + n.length > f.start)) found.push({ id, start: m.index, end: m.index + n.length })
    }
  }
  return found.filter((f) => f.id && !OWNS_FUND[0].test(text.slice(f.end)) && !OWNS_FUND[1].test(text.slice(0, f.start))).sort((a, b) => a.start - b.start)
}

// This is an AI map: old hardware wars and phone patents don't belong on it.
const AI_WORDS = /\b(?:AI|artificial intelligence|machine learning|GPUs?|TPUs?|LLMs?|language models?|neural|data cent(?:er|re)s?|chatbots?|autonomous|self-driving|robot\w*|supercomputer\w*|generative|foundation models?|deep learning)\b/
const GIANTS = new Set(['Big tech', 'Chips & hardware'])
function yearOf(s) {
  const now = new Date().getFullYear()
  const years = (t) => [...t.matchAll(/\b(?:19|20)\d\d\b/g)].map((m) => +m[0]).filter((y) => y >= 1950 && y <= now)
  return years(s.text)[0] ?? years(s.cited.map((r) => r.date).join(' '))[0] ?? null
}
function relevant(hit, year, text) {
  if (year && year < 2010) return false
  const [a, b] = [companies.get(hit.from), companies.get(hit.to)]
  const general = (c) => GIANTS.has(c.group) || c.group === 'Investors'
  if (general(a) && general(b)) return AI_WORDS.test(text)
  return true
}
// A deal that was later called off must not show as an acquisition.
const DEAD_DEAL = /\b(?:acqui\w+|merger|deal|buy|takeover|purchase)\b[^.]*\b(?:abandon\w*|terminat\w*|called off|collaps\w*|reject\w*|cancel\w*|fell through|withdr\w*|scrapped)\b|\b(?:abandon\w*|terminat\w*|called off|reject\w*|cancel\w*|scrapped)\b[^.]*\b(?:acqui\w+|merger|deal|takeover|purchase)\b/i
const deadDeals = new Set()

const evidence = []
let sentences = 0, pairs = 0
const IMPLIED = /^(?:[^,]{0,60}, )?(?:the (?:company|firm|startup|start-up|lab|group|corporation|fund|organi[sz]ation)|it|they)\b/i
for (const c of companies.values()) for (const a of c.articles) {
  const lines = toSentences(a.text)
  const linkedHere = new Set([c.id, ...lines.flatMap((s) => s.links.map((l) => byTitle.get(l.target.toLowerCase()))).filter(Boolean)])
  for (const s of lines) {
    sentences++
    const mentions = mentionsIn(s.text, linkedHere)
    const ids = [...new Set(mentions.map((m) => m.id))]
    let implied = null
    if (!ids.includes(c.id) && ids.length && (IMPLIED.test(s.text) || !/^«|^[A-Z]/.test(s.text) || /\b(?:rais\w+|round|funding|investors?)\b/i.test(s.text))) { implied = c.id; ids.push(c.id) }
    if (ids.length < 2 || ids.length > 14) continue
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      // Only pairs that include the article's own company: names that merely share
      // a list ("investors include X and Y") say nothing about each other.
      if (ids[i] !== c.id && ids[j] !== c.id) continue
      if (DEAD_DEAL.test(s.text)) deadDeals.add([ids[i], ids[j]].sort().join('|'))
      pairs++
      const useImplied = implied && (ids[i] === implied || ids[j] === implied) ? implied : null
      const hit = classify(s.text, mentions, ids[i], ids[j], useImplied)
      if (!hit) continue
      const year = yearOf(s)
      if (!relevant(hit, year, s.text)) continue
      evidence.push({ key: createHash('sha1').update([hit.type, hit.from, hit.to, s.text].join('|')).digest('hex').slice(0, 7), ...hit, year, reported: /\b(?:reported(?:ly)?|according to (?:sources|people)|sources said)\b/i.test(s.text), quote: s.text, article: a.title, revid: a.revid, section: s.section, cited: s.cited.slice(0, 3) })
    }
  }
}
for (let i = evidence.length - 1; i >= 0; i--) {
  const e = evidence[i]
  if (e.type === 'acquisition' && deadDeals.has([e.from, e.to].sort().join('|'))) { console.log(`Dropped called-off deal: ${e.from} / ${e.to}: ${e.quote.slice(0, 90)}`); evidence.splice(i, 1) }
}
const list = [...companies.values()].map(({ articles: as, names: n, ...c }) => ({ ...c, names: [...n], revid: as[0].revid }))
fs.writeFileSync(new URL('./cache/evidence.json', import.meta.url), JSON.stringify({ companies: list, evidence, sentences }))
const count = (f) => Object.entries(evidence.reduce((o, e) => ((o[f(e)] = (o[f(e)] ?? 0) + 1), o), {})).sort((a, b) => b[1] - a[1])
const key = (e) => [e.from, e.to].sort().join('|')
console.log(`${companies.size} companies, ${sentences} sentences read, ${pairs} company pairs checked`)
console.log(`${evidence.length} pieces of evidence, ${new Set(evidence.map(key)).size} company pairs linked, ${evidence.filter((e) => e.cited.length).length} with a cited source`)
console.log(count((e) => e.type).map((x) => x.join(' ')).join(', '))
