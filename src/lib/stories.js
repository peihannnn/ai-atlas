// The questions on the home page. Every number in a headline is counted from
// the data, so a headline can't drift away from the evidence under it.
const TECH = new Set(['Big tech', 'Chips & hardware', 'Cloud & data'])
const MONEY = 'investment', DEALS = new Set(['supply', 'partnership'])
const LIMIT = 14

// One line per pair and kind: money, or a supply or partnership deal.
function linesBetween(atlas, hubs) {
  const lines = new Map()
  for (const l of atlas.links) {
    const kind = l.type === MONEY ? 'money' : DEALS.has(l.type) ? 'deal' : null
    if (!kind) continue
    // Money and supplies count only when they flow into the hub.
    const hub = hubs.has(l.to) ? l.to : l.type === 'partnership' && hubs.has(l.from) ? l.from : null
    if (!hub) continue
    const other = hub === l.to ? l.from : l.to
    if (hubs.has(other)) continue
    const key = `${other}>${hub}>${kind}`
    if (!lines.has(key)) lines.set(key, { key, a: other, b: hub, kind, links: [] })
    lines.get(key).links.push(l)
  }
  return [...lines.values()]
}

// Backers on one side, labs in the middle, tech companies on the other side.
function lanes(atlas, labs) {
  // Chinese labs together at the end: they share backers with each other.
  labs = labs.toSorted((a, b) => (a.region === 'China') - (b.region === 'China') || b.degree - a.degree)
  const hubs = new Set(labs.map((c) => c.id)), all = linesBetween(atlas, hubs)
  const reach = new Map()
  for (const l of all) (reach.get(l.a) ?? reach.set(l.a, new Set()).get(l.a)).add(l.b)
  const proof = (id) => all.filter((l) => l.a === id).reduce((n, l) => n + l.links.reduce((m, x) => m + x.evidence.length, 0), 0)
  const rank = (ids) => ids.sort((x, y) => reach.get(y).size - reach.get(x).size || proof(y) - proof(x) || x.localeCompare(y))
  const tech = (id) => TECH.has(atlas.byId.get(id).group)
  const backers = rank([...new Set(all.filter((l) => l.kind === 'money' && !tech(l.a)).map((l) => l.a))])
  const firms = rank([...reach.keys()].filter(tech))
  const left = { title: 'Investors', first: true, ids: backers.slice(0, LIMIT), of: backers.length }
  // Tech companies in their three kinds, which also explains the icon colours.
  const best = new Set(firms.slice(0, LIMIT))
  const right = [...TECH].map((title) => ({ title, ids: firms.filter((id) => best.has(id) && atlas.byId.get(id).group === title), of: firms.filter((id) => atlas.byId.get(id).group === title).length })).filter((g) => g.ids.length)
  const middle = { title: 'AI labs', ids: labs.map((c) => c.id), hub: true }
  const shown = new Set([...left.ids, ...best])
  const money = new Map()
  for (const l of all) if (l.kind === 'money') money.set(l.a, (money.get(l.a) ?? 0) + 1)
  return { columns: [[left], [middle], right], narrow: [[left, ...right], [middle]], lines: all.filter((l) => shown.has(l.a)), money,
    note: (id) => { const names = labs.filter((c) => reach.get(id).has(c.id)).map((c) => c.name.replace(/ (AI )?\(.*| AI$/, '')); return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ') } }
}

const labsOf = (atlas) => atlas.companies.filter((c) => c.group === 'Model labs' && c.degree).sort((a, b) => b.degree - a.degree)
const backersOf = (atlas, id) => new Set(atlas.linksOf.get(id).filter((l) => l.type === MONEY && l.to === id).map((l) => l.from))
export const sharedBackers = (atlas, a, b) => { const other = backersOf(atlas, b); return [...backersOf(atlas, a)].filter((id) => other.has(id)) }

const BUILD = {
  map(atlas) {
    const labs = labsOf(atlas).slice(0, 10), { money, ...view } = lanes(atlas, labs)
    const several = [...money.values()].filter((n) => n > 1).length
    return { ...view, figure: several, label: 'backers shared by rival labs', title: 'Rival AI labs share the same backers',
      text: `${several} of the ${money.size} investors and companies behind these ${labs.length} labs have funded more than one of them.`,
      lead: { type: 'investment', from: 'amazon', to: 'openai', has: '$110 billion' } }
  },
  both(atlas) {
    const ids = sharedBackers(atlas, 'openai', 'anthropic').sort((x, y) => atlas.byId.get(y).degree - atlas.byId.get(x).degree)
    const middle = { title: 'Backers of both', ids }, a = { title: 'AI lab', ids: ['openai'], hub: true }, b = { title: 'AI lab', ids: ['anthropic'], hub: true }
    return { columns: [[a], [middle], [b]], narrow: [[middle], [{ title: 'AI labs', ids: ['openai', 'anthropic'], hub: true }]],
      lines: linesBetween(atlas, new Set(['openai', 'anthropic'])).filter((l) => l.kind === 'money' && ids.includes(l.a)),
      figure: ids.length, label: 'back both OpenAI and Anthropic', note: (id) => atlas.byId.get(id).group,
      title: `${ids.length} investors have backed both OpenAI and Anthropic`,
      text: 'The two labs compete with each other, but much of the money behind them is the same.',
      lead: { type: 'rival', from: 'openai', to: 'anthropic', has: 'ad-free' } }
  },
  nvidia(atlas) {
    const mine = atlas.linksOf.get('nvidia'), other = (l) => (l.from === 'nvidia' ? l.to : l.from)
    const funded = [...new Set(mine.filter((l) => l.type === MONEY && l.from === 'nvidia').map((l) => l.to))].sort((x, y) => atlas.byId.get(y).degree - atlas.byId.get(x).degree)
    const isDeal = (l) => l.type === 'partnership' || (l.type === 'supply' && l.from === 'nvidia')
    const deals = new Set(mine.filter(isDeal).map(other))
    const lines = []
    for (const id of funded) for (const [kind, test] of [['money', (l) => l.type === MONEY && l.from === 'nvidia'], ['deal', isDeal]]) {
      const links = mine.filter((l) => other(l) === id && test(l))
      if (links.length) lines.push({ key: `${id}>${kind}`, a: id, b: 'nvidia', kind, links })
    }
    const left = { title: 'Funded, and has a deal with Nvidia', first: true, ids: funded.filter((id) => deals.has(id)) }, right = { title: 'Funded', ids: funded.filter((id) => !deals.has(id)) }
    const hub = { title: 'Chipmaker', ids: ['nvidia'], hub: true }
    return { columns: [[left], [hub], [right]], narrow: [[left, right], [hub]], lines,
      figure: funded.length, label: 'companies funded by Nvidia', note: (id) => atlas.byId.get(id).group,
      title: `Nvidia has funded ${funded.length} companies, and has deals with ${left.ids.length} of them`,
      text: 'Its deal with OpenAI was meant to be circular: Nvidia invests, and OpenAI buys Nvidia chips.',
      lead: { type: 'partnership', from: 'nvidia', to: 'openai', has: 'circular' } }
  },
  china(atlas) {
    const labs = labsOf(atlas).filter((c) => c.region === 'China' && backersOf(atlas, c.id).size), { money, ...view } = lanes(atlas, labs)
    const [id, n] = [...money].sort((x, y) => y[1] - x[1])[0]
    return { ...view, figure: `${n} of ${labs.length}`, label: `Chinese labs backed by ${atlas.byId.get(id).name}`, title: `${atlas.byId.get(id).name} has backed ${n === labs.length ? `all ${n}` : n} of these Chinese AI labs`,
      text: `That covers every Chinese lab with funding records here. Of their ${money.size} backers, ${[...money.values()].filter((x) => x > 1).length} back more than one.`,
      lead: { type: 'investment', from: 'tencent', to: 'zhipu-z-ai', has: '2.5 billion yuan' } }
  },
}

export const STORIES = Object.keys(BUILD).map((id) => ({ id }))

export function buildStory(atlas, id) {
  return { id, ...BUILD[id](atlas) }
}

// The quote shown before anyone points at the picture.
export function leadQuote(atlas, evidence, { type, from, to, has }) {
  const link = atlas.links.find((l) => l.type === type && [l.from, l.to].includes(from) && [l.from, l.to].includes(to))
  const items = link?.evidence.map((i) => evidence[i]).filter((e) => e.quote) ?? []
  return items.length ? { link, item: items.find((e) => e.quote.includes(has)) ?? items[0] } : null
}

// Latest valuation of the companies in a picture, highest first.
export function worthOf(atlas, story, limit = 8) {
  const ids = new Set(story.lines.flatMap((l) => [l.a, l.b]))
  return [...ids].filter((id) => atlas.series[id]?.valuation?.length).map((id) => ({ company: atlas.byId.get(id), ...atlas.series[id].valuation.at(-1) }))
    .sort((a, b) => b.value - a.value).slice(0, limit)
}

// The guessing game on the landing page. Each round ends in a fact counted from
// the data. A name that is not an answer only means there is no record here, so
// the wrong names are hand-picked and tests check them against the links.
export function quiz(atlas) {
  const name = (id) => atlas.byId.get(id).name.replace(/ \(.*/, ''), degree = (id) => atlas.byId.get(id).degree
  const money = (from, to) => atlas.links.filter((l) => l.type === MONEY && l.from === from && l.to === to).slice(0, 1)
  const both = sharedBackers(atlas, 'openai', 'anthropic')
  const funded = [...new Set(atlas.linksOf.get('nvidia').filter((l) => l.type === MONEY && l.from === 'nvidia').map((l) => l.to))]
  const labs = labsOf(atlas).slice(0, 10).map((c) => c.id), count = new Map()
  for (const lab of labs) for (const id of backersOf(atlas, lab)) if (!labs.includes(id)) count.set(id, (count.get(id) ?? 0) + 1)
  const ranked = [...count.keys()].sort((x, y) => count.get(y) - count.get(x) || degree(y) - degree(x)), several = ranked.filter((id) => count.get(id) > 1)
  return [
    { slug: 'both', ask: 'Who backed both OpenAI and Anthropic?', right: ['nvidia', 'microsoft', 'amazon', 'sequoia-capital'], wrong: ['softbank', 'google', 'thrive-capital', 'lightspeed-venture-partners'],
      title: `${both.length} investors backed both OpenAI and Anthropic`, more: { href: '#/ask/both', text: `See all ${both.length}` },
      proof: (id) => [...money(id, 'openai'), ...money(id, 'anthropic')],
      miss: (id) => `No record here of ${name(id)} backing ${money(id, 'openai').length ? 'Anthropic' : 'OpenAI'}` },
    { slug: 'nvidia', ask: 'Which of these did Nvidia fund?', right: ['mistral-ai', 'perplexity', 'figure-ai', 'wayve'], wrong: ['harvey', 'anduril-industries', 'deepseek', 'minimax'],
      title: `Nvidia has funded ${funded.length} of the companies here`, more: { href: '#/ask/nvidia', text: `See all ${funded.length}` },
      proof: (id) => money('nvidia', id), miss: (id) => `No record here of Nvidia funding ${name(id)}` },
    { slug: 'most', ask: `Who funded the most of ${labs.length} rival AI labs?`, right: ranked.slice(0, 1), wrong: ranked.slice(1, 8),
      title: `${several.length} of the ${count.size} backers of ${labs.length} leading AI labs funded more than one`, more: { href: '#/money', text: 'See who backs whom' },
      proof: (id) => labs.flatMap((lab) => money(id, lab)), miss: (id) => `Close: ${name(id)} funded ${count.get(id)}. Someone funded more`, note: (id) => `${count.get(id)} labs` },
  ]
}
