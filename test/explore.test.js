import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildAtlas, neighbours, tieOf } from '../src/lib/atlas.js'
import { recordsOf } from '../src/lib/journey.js'
import { FILTERS, ONE_WAY, VERB, along, alsoWork, briefDate, firstOf, readLink, readRecord, sameAs, claimOf, countsOf, exploreHash, figuresOf, layout, pairsOf, parseHash, recordKey, sample, sourcesOf, whenOf } from '../src/lib/explore.js'
import { shortName } from '../src/lib/world.js'

const load = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url)))
const atlas = buildAtlas(load('atlas.json')), evidence = load('evidence.json')
const linkOf = (from, to, type) => atlas.links.find((l) => l.from === from && l.to === to && l.type === type)
const names = (id) => { const c = atlas.byId.get(id); return [c.name, ...c.names] }

test('an address survives the trip there and back', () => {
  const s = { focus: 'openai', pair: 'nvidia', type: 'investment', from: 'nvidia', record: 'abc12', filter: 'funded', view: 'list' }
  const { parts, query } = parseHash(exploreHash(s))
  assert.deepEqual(parts, ['sea', 'openai', 'nvidia'])
  assert.deepEqual({ focus: parts[1], pair: parts[2], ...query }, s)
  assert.equal(exploreHash({ focus: 'openai', filter: 'all' }), '#/sea/openai')
})
test('old addresses are read as before', () => {
  assert.deepEqual(parseHash('#/sea').parts, ['sea'])
  assert.deepEqual(parseHash('#/company/openai/nvidia/business').parts, ['company', 'openai', 'nvidia', 'business'])
  assert.deepEqual(parseHash('#/sea/openai/%').parts, ['sea', 'openai', '%'])
  assert.deepEqual(parseHash('').parts, [''])
})
test('every record has its own key, whatever the order', () => {
  assert.equal(new Set(evidence.map(recordKey)).size, evidence.length)
  const first = evidence[0]
  assert.equal(recordKey({ ...first }), recordKey(first))
})

test('groups match the links, and a pair appears once in Overview', () => {
  for (const c of atlas.companies.filter((c) => c.degree)) {
    const all = pairsOf(atlas, c.id), near = neighbours(atlas, c.id), counts = countsOf(atlas, c.id)
    assert.equal(all.length, near.length); assert.equal(new Set(all.map((p) => p.id)).size, all.length)
    for (const f of FILTERS.slice(1)) {
      const list = pairsOf(atlas, c.id, f.id)
      assert.equal(list.length, near.filter((n) => n.links.some((l) => tieOf(l, c.id) === f.id)).length); assert.equal(counts[f.id], list.length)
      for (const p of list) assert.equal(tieOf(p.link, c.id), f.id)
    }
  }
})
test('OpenAI and Nvidia: once in Overview, and under both filters', () => {
  const pair = pairsOf(atlas, 'openai').filter((p) => p.id === 'nvidia')
  assert.equal(pair.length, 1); assert.equal(pair[0].link.type, 'investment'); assert.deepEqual(pair[0].groups, ['funded', 'business'])
  assert.equal(pairsOf(atlas, 'openai', 'business').find((p) => p.id === 'nvidia').link.type, 'partnership')
})
test('the first view of OpenAI', () => {
  const shown = sample(pairsOf(atlas, 'openai'), 'all', false), at = Object.fromEntries(shown.map((p) => [p.id, p]))
  for (const id of ['microsoft', 'nvidia']) { assert.equal(at[id].group, 'funded'); assert.equal(at[id].link.to, 'openai') }
  assert.equal(at.harvey.group, 'backs'); assert.equal(at.harvey.link.from, 'openai')
})
test('the sample: a fair size, a place for each group, and always the chosen one', () => {
  for (const c of atlas.companies.filter((c) => c.degree)) for (const small of [false, true]) for (const f of FILTERS) {
    const pairs = pairsOf(atlas, c.id, f.id); if (!pairs.length) continue
    const shown = sample(pairs, f.id, small)
    assert.ok(shown.length && shown.length <= (small ? 6 : 10), `${c.id} ${f.id} ${shown.length}`)
    if (f.id === 'all') assert.deepEqual(new Set(shown.map((p) => p.group)), new Set(pairs.map((p) => p.group)), c.id)
    const last = pairs.at(-1).id
    assert.ok(sample(pairs, f.id, small, last).some((p) => p.id === last))
  }
})

// A stand-in for the browser's own measuring, a little wider than the real letters.
const measure = (text, size) => text.length * size * 0.56
test('nothing overlaps on the map, for any company at any size', () => {
  const problems = []
  const box = (n, small) => ({ l: n.x - n.wide / 2, r: n.x + n.wide / 2, t: n.y, b: n.y + n.high })
  const cross = (a, b, slack = 1) => a.l < b.r - slack && b.l < a.r - slack && a.t < b.b - slack && b.t < a.b - slack
  for (const [w, h0, small] of [[1360, 610, false], [950, 610, false], [950, 505, false], [1286, 505, false], [580, 505, true], [944, 505, false], [896, 505, false], [820, 505, true], [350, 580, true], [335, 520, true], [320, 520, true], [280, 520, true], [700, 700, true]])
    for (const c of atlas.companies.filter((c) => c.degree)) for (const f of FILTERS) {
      const pairs = pairsOf(atlas, c.id, f.id); if (!pairs.length) continue
      const draw = (h) => layout({ shown: sample(pairs, f.id, small), name: shortName(c), w, h, small, filter: f.id, measure }), first = draw(h0), h = w < 500 ? Math.max(h0, first.need) : h0, m = draw(h)
      const say = (what) => problems.push(`${w}x${h} ${c.id} ${f.id}: ${what}`)
      const o = m.focus, hubs = [{ l: o.x - o.art * 0.6, r: o.x + o.art * 0.6, t: o.y, b: o.y + o.art }, { ...box(o), t: o.y + o.art }], nodes = m.nodes.map((n) => ({ id: n.id, ...box(n) }))
      const verbs = m.edges.map((e) => { const [x, y] = along(e.c, e.t), wide = e.verb - 2, l = e.beside ? x + 8 : x - wide / 2; return { id: e.id, l, r: l + wide, t: y - 10, b: y + 10 } })
      assert.equal(m.nodes.length, m.edges.length)
      nodes.forEach((a, i) => {
        if (a.l < -2 || a.r > w + 2 || a.t < -4 || a.b > h + 4) say(`${a.id} is off the page`)
        if (hubs.some((h) => cross(a, h))) say(`${a.id} is on the centre`)
        for (const b of nodes.slice(i + 1)) if (cross(a, b)) say(`${a.id} is on ${b.id}`)
        for (const v of verbs) if (v.l < -4 || v.r > w + 4) say(`the verb of ${v.id} is cut`); else if (cross(a, v, 4)) say(`the verb of ${v.id} is on ${a.id}`)
        for (const e of m.edges) if (e.id !== a.id) for (let t = 0; t <= 1; t += 0.05) { const [x, y] = along(e.c, t); if (x > a.l + 3 && x < a.r - 3 && y > a.t + 3 && y < a.b - 3) { say(`the line of ${e.id} crosses ${a.id}`); break } }
      })
      verbs.forEach((a, i) => { if (hubs.some((h) => cross(a, h, 4))) say(`the verb of ${a.id} is on the centre`); for (const b of verbs.slice(i + 1)) if (cross(a, b)) say(`the verbs of ${a.id} and ${b.id} meet`) })
      for (const n of m.nodes) { if (n.group === 'funded' && n.y + n.high / 2 > m.focus.y + m.focus.high) say(`${n.id} invested, but is below`); if (n.group === 'backs' && n.y + n.high < m.focus.y) say(`${n.id} got the money, but is above`) }
    }
  const kinds = Object.entries(Object.groupBy(problems, (p) => p.split(' ')[0] + ' ' + p.split(' ')[2] + ' ' + p.replace(/^[^:]*: /, '').replace(/(?<=of |^)[\w-]+(?= )|(?<=(?:on|and|crosses) )(?!the centre)[\w-]+/g, 'x'))).map(([k, l]) => `${l.length} ${k}, such as ${l[0]}`)
  assert.equal(problems.length, 0, kinds.join('\n'))
})
test('the same company is drawn the same way every time', () => {
  const draw = () => JSON.stringify(layout({ shown: sample(pairsOf(atlas, 'openai'), 'all', false), name: 'OpenAI', w: 1360, h: 610, small: false, filter: 'all', measure }).edges)
  assert.equal(draw(), draw())
})
test('arrows go from who acted to who received', () => {
  for (const t of ['partnership', 'rival', 'legal']) assert.ok(!ONE_WAY.has(t))
  assert.equal(claimOf(atlas, linkOf('nvidia', 'openai', 'investment')), 'Nvidia invested in OpenAI')
  assert.equal(claimOf(atlas, linkOf('openai', 'harvey', 'investment')), 'OpenAI invested in Harvey')
  for (const l of atlas.links) { assert.ok(VERB[l.type]); assert.ok(claimOf(atlas, l)) }
})

test('October 2024: the round, the valuation and the investor’s own part are kept apart', () => {
  const e = recordsOf(evidence, linkOf('nvidia', 'openai', 'investment')).find((e) => e.quote?.startsWith('In October 2024'))
  assert.deepEqual(figuresOf(e, names('nvidia')), { round: null, total: '$6.6B', valuation: '$157B', share: null })
  assert.deepEqual(whenOf(e), { event: 'October 2024', published: 'October 2, 2024' })
  assert.equal(sourcesOf(e)[0].name, 'Reuters')
})
test('figures are left out unless the sentence is plain', () => {
  const read = (quote, who = ['Acme Capital']) => figuresOf({ type: 'investment', quote, cited: [] }, who)
  assert.equal(read('Acme Capital invested in Beta.'), null)
  assert.equal(read('Acme Capital has committed to investing up to $4 billion in Beta.'), null)
  assert.equal(read('Beta raised $5 million in 2019 and raised $20 million in 2021 from Acme Capital.'), null)
  assert.equal(read('By 2023, the company had raised $230 million from Acme Capital.'), null)
  assert.deepEqual(read('Beta raised over $10 million in a Series A round led by Acme Capital, valuing the company at $90 million.'), { round: 'Series A', total: 'over $10M', valuation: '$90M', share: null })
  assert.deepEqual(read('In 2024, Acme Capital invested $3 million in Beta.'), { round: null, total: null, valuation: null, share: '$3M' })
})
test('a figure shown always comes from its own sentence', () => {
  for (const e of evidence.filter((e) => e.type === 'investment')) {
    const f = figuresOf(e, names(e.from)); if (!f) continue
    for (const v of [f.total, f.valuation, f.share]) if (v) assert.ok((e.quote ?? e.note).includes(v.match(/[\d.,]+/)[0]), `${e.from} ${e.to} ${v}`)
  }
})
test('every record has a source that opens', () => { for (const e of evidence) { const s = sourcesOf(e); assert.ok(s.length); for (const x of s) assert.match(x.url, /^https?:/) } })

// ---- One contribution, however many reports
const nvidia = readLink(atlas, evidence, linkOf('nvidia', 'openai', 'investment'))
test('February and March 2026 are one investment by Nvidia, and October 2024 is another', () => {
  assert.deepEqual(nvidia.map((r) => [r.brief, r.stage, r.share]), [['Mar 2026', 'Closed', '$30B'], ['Feb 2026', 'Announced', '$30B'], ['Oct 2024', 'Closed', 'Undisclosed']])
  assert.deepEqual(sameAs(nvidia, nvidia[0]).same, [nvidia[1]]); assert.deepEqual(sameAs(nvidia, nvidia[2]), { same: [], unsure: [] })
})
test('the March record keeps the source of the amount and names the source of the closing', () => {
  assert.deepEqual(sourcesOf(nvidia[0].e).map((s) => [s.name, s.date, s.gives]), [['techcrunch.com', 'February 27, 2026', 'the amount'], ['openai.com', 'March 31, 2026', 'the closing']])
  // No record may say "closed" on the word of a page published before the closing.
  for (const e of evidence.filter((e) => e.date)) assert.ok(e.cited.some((c) => c.date === e.date), e.note)
})
test('records that only look alike are flagged, not merged', () => {
  const make = (quote, url, more) => readRecord({ type: 'investment', from: 'a', to: 'b', quote, cited: [{ url, publisher: 'x', date: 'May 1, 2024' }], page: 'B', pageUrl: 'https://x.org', ...more }, ['Acme'])
  const a = make('In May 2024, Acme invested $5 million in Beta.', 'https://x.org/1'), b = make('In June 2024, Acme invested $5 million in Beta.', 'https://x.org/2'), c = make('In May 2020, Acme invested $5 million in Beta.', 'https://x.org/3')
  assert.deepEqual(sameAs([a, b, c], a), { same: [], unsure: [b] })
  const d = make('In May 2024, Acme invested $5 million in Beta.', 'https://x.org/1', { roundId: 'b/1' }), e = make('In June 2024, Acme invested $5 million in Beta.', 'https://x.org/1', { roundId: 'b/2' })
  assert.deepEqual(sameAs([d, e], d), { same: [], unsure: [] })
})
test('undisclosed, not stated and unread are different things, and none is zero', () => {
  const share = (quote) => readRecord({ type: 'investment', quote, cited: [], page: 'B', pageUrl: 'https://x.org' }, ['Acme']).share
  assert.equal(share('In 2024, Beta raised $5 million in a Series A round led by Acme.'), 'Undisclosed')
  assert.equal(share('Acme is an investor in Beta.'), 'Not stated')
  assert.equal(share('Acme has committed up to $4 billion to Beta.'), 'See the passage')
})
test('a record opens on the latest confirmed round, and a press report only if there is nothing else', () => {
  for (const l of atlas.links.filter((l) => l.type === 'investment')) {
    const list = readLink(atlas, evidence, l), first = firstOf(list); assert.ok(first)
    if (first.e.reported) assert.ok(list.every((r) => r.e.reported), `${l.from} ${l.to}`)
    for (const r of list) { assert.ok(r.what && r.share); if (r.stage === 'Closed') assert.match(r.e.quote ?? r.e.note, /closed|completed/i) }
  }
  assert.equal(briefDate('October 2, 2024'), 'Oct 2024'); assert.equal(briefDate('2018'), '2018'); assert.equal(briefDate(null), null)
})
test('investors that also work with a company are in both groups', () => {
  for (const c of atlas.companies.filter((c) => c.degree)) for (const p of alsoWork(pairsOf(atlas, c.id, 'funded'))) assert.ok(p.groups.includes('funded') && p.groups.includes('business'), `${c.id} ${p.id}`)
  assert.ok(alsoWork(pairsOf(atlas, 'openai', 'funded')).some((p) => p.id === 'nvidia'))
  assert.equal(exploreHash({ focus: 'openai', filter: 'funded', also: 'works' }), '#/sea/openai?filter=funded&also=works')
  assert.equal(exploreHash({ focus: 'openai', filter: 'backs', also: 'works' }), '#/sea/openai?filter=backs')
})
