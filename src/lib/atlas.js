// Turns the three CSV tables into lookups. No browser code here, so the
// validator and the tests can use the same functions as the site.
import { csvParse } from 'd3-dsv'

export const TIE_TYPES = ['funding', 'acquisition', 'people', 'rival']
export const STATUSES = ['confirmed', 'reported']

export function buildAtlas({ companiesCsv, fundersCsv, tiesCsv }) {
  const companies = csvParse(companiesCsv).map((c) => ({ ...c, kind: 'company' }))
  const funders = csvParse(fundersCsv).map((f) => ({ ...f, kind: 'funder' }))
  const ties = csvParse(tiesCsv)
  return { companies, funders, ties, byId: new Map([...companies, ...funders].map((n) => [n.id, n])) }
}

// "Who funds this company?" One entry per funder, with every round it joined.
export function fundedBy(atlas, companyId) {
  return groupFunding(atlas, (t) => t.to === companyId, (t) => t.from)
}

// "What does this funder back?" The same question from the other end.
export function backs(atlas, funderId) {
  return groupFunding(atlas, (t) => t.from === funderId, (t) => t.to)
}

function groupFunding(atlas, matches, otherEnd) {
  const groups = new Map()
  for (const tie of atlas.ties) {
    if (tie.type !== 'funding' || !matches(tie)) continue
    const id = otherEnd(tie)
    if (!groups.has(id)) groups.set(id, { node: atlas.byId.get(id), ties: [] })
    groups.get(id).ties.push(tie)
  }
  return [...groups.values()]
}

export function otherTies(atlas, id) {
  return atlas.ties.filter((t) => t.type !== 'funding' && (t.from === id || t.to === id))
}

// Funders ranked by how many different companies they back.
export function rankFunders(atlas) {
  return atlas.funders
    .map((funder) => ({ funder, companies: backs(atlas, funder.id).map((b) => b.node) }))
    .filter((r) => r.companies.length > 0)
    .sort((a, b) => b.companies.length - a.companies.length || a.funder.name.localeCompare(b.funder.name))
}

// The nodes and lines to draw. Several rounds between one pair become one line.
export function graphFor(atlas, { region = 'All', types = TIE_TYPES, sharedOnly = true, keep = null } = {}) {
  const companyIds = new Set(
    atlas.companies.filter((c) => region === 'All' || c.region === region).map((c) => c.id),
  )
  const shared = new Set(rankFunders(atlas).filter((r) => r.companies.length > 1).map((r) => r.funder.id))
  const links = new Map()
  for (const t of atlas.ties) {
    if (!types.includes(t.type) || !companyIds.has(t.to)) continue
    const fromCompany = atlas.byId.get(t.from).kind === 'company'
    if (fromCompany && !companyIds.has(t.from)) continue
    const touchesKept = keep && (t.from === keep || t.to === keep)
    if (t.type === 'funding' && sharedOnly && !shared.has(t.from) && !touchesKept) continue
    links.set(`${t.from}|${t.to}|${t.type}`, { source: t.from, target: t.to, type: t.type })
  }
  // Name the funders that matter in this view; the rest are drawn as dots.
  const named = new Set(shared)
  for (const l of links.values()) {
    if (l.type !== 'funding' || l.source === keep || l.target === keep) named.add(l.source).add(l.target)
  }
  const ids = new Set(companyIds)
  for (const l of links.values()) ids.add(l.source).add(l.target)
  return {
    nodes: [...ids].map((id) => ({ ...atlas.byId.get(id), named: named.has(id) })),
    links: [...links.values()],
  }
}

export function validate(atlas) {
  const errors = []
  const seenIds = new Set()
  const isUrl = (s) => /^https:\/\/\S+$/.test(s ?? '')
  for (const n of [...atlas.companies, ...atlas.funders]) {
    if (!n.id || !n.name) errors.push(`Row without id or name: ${JSON.stringify(n)}`)
    if (seenIds.has(n.id)) errors.push(`Duplicate id: ${n.id}`)
    seenIds.add(n.id)
  }
  for (const c of atlas.companies) {
    if (!isUrl(c.source)) errors.push(`${c.id}: missing source`)
    if (!STATUSES.includes(c.status)) errors.push(`${c.id}: bad status "${c.status}"`)
  }
  const seenTies = new Set()
  for (const t of atlas.ties) {
    const key = [t.from, t.to, t.type, t.round].join('|')
    if (seenTies.has(key)) errors.push(`Duplicate tie: ${key}`)
    seenTies.add(key)
    for (const end of [t.from, t.to]) if (!atlas.byId.has(end)) errors.push(`${key}: unknown id "${end}"`)
    if (t.from === t.to) errors.push(`${key}: links to itself`)
    if (!TIE_TYPES.includes(t.type)) errors.push(`${key}: bad type`)
    if (!STATUSES.includes(t.status)) errors.push(`${key}: bad status`)
    if (!isUrl(t.source)) errors.push(`${key}: missing source`)
  }
  for (const f of atlas.funders) {
    if (!atlas.ties.some((t) => t.from === f.id)) errors.push(`${f.id}: funder with no ties`)
  }
  return errors
}
