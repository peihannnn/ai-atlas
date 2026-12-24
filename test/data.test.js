// Checks the published database itself. The site won't deploy if one fails.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { STORIES, quiz, buildStory, leadQuote, worthOf } from '../src/lib/stories.js'
import { layoutFlow } from '../src/lib/flow.js'
import { SIZE, poseBody, single } from '../src/lib/octopus.js'
import { HANDS, SIDES, choose, stretch } from '../src/lib/grab.js'
import { CATEGORIES, WORLD, layoutWorld, shortName, touch, world } from '../src/lib/world.js'
import { LABELS, PAIRS, PICKS, backersOf, connected, landscape, proofOf, proofs, sharedBackers, sheets, topBackers } from '../src/lib/journey.js'
import { GROUPS, LENSES, TIES, tieOf, buildAtlas, findPath, markNames, neighbours, search, sideOf, visibleLinks } from '../src/lib/atlas.js'
const read = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url)))
const data = read('atlas.json'), evidence = read('evidence.json'), atlas = buildAtlas(data)
const corrections = JSON.parse(readFileSync(new URL('../pipeline/corrections.json', import.meta.url)))

test('every link has evidence about the same two companies', () => {
  for (const l of data.links) {
    assert.ok(l.evidence.length > 0)
    for (const i of l.evidence) assert.deepEqual([evidence[i].type, evidence[i].from, evidence[i].to], [l.type, l.from, l.to])
  }
})
test('every piece of evidence has a source to open', () => {
  for (const e of evidence) {
    assert.ok(e.pageUrl || e.cited.length, `${e.from} / ${e.to}`)
    for (const c of e.cited) assert.match(c.url, /^https?:\/\//)
    if (e.quote) assert.match(e.pageUrl, /oldid=\d+$/)
  }
})
test('ids are unique, known and never linked to themselves', () => {
  assert.equal(atlas.byId.size, data.companies.length)
  for (const l of data.links) { assert.ok(atlas.byId.has(l.from) && atlas.byId.has(l.to)); assert.notEqual(l.from, l.to) }
})
test('headline numbers match the data', () => {
  assert.equal(data.stats.evidence, evidence.length)
  assert.equal(data.stats.pairs, new Set(data.links.map((l) => [l.from, l.to].sort().join())).size)
  assert.equal(data.stats.quotes, evidence.filter((e) => e.quote).length)
  assert.equal(data.stats.linked, data.companies.filter((c) => c.degree).length)
})
test('known facts come out the right way round', () => {
  assert.ok(has('investment', 'amazon', 'anthropic'))
  assert.ok(has('acquisition', 'spacex', 'xai-spacexsi') && !has('acquisition', 'xai-spacexsi', 'spacex'))
  assert.ok(has('people', 'openai', 'anthropic'))
  assert.ok(!has('acquisition', 'adobe', 'figma'), 'called-off deal')
})
test('path finder returns a connected chain', () => {
  const p = findPath(atlas, 'mistral-ai', 'moonshot-ai-kimi')
  assert.equal(p[0].from, 'mistral-ai'); assert.equal(p.at(-1).to, 'moonshot-ai-kimi')
  p.forEach((s, i) => { assert.ok(s.links.length); if (i) assert.equal(s.from, p[i - 1].to) })
  assert.equal(findPath(atlas, 'openai', 'openai'), null)
})
test('search, filters and highlighting', () => {
  assert.equal(search(atlas, 'kimi')[0].id, 'moonshot-ai-kimi')
  assert.ok(visibleLinks(atlas, { lens: 'money' }).every((l) => l.type === 'investment'))
  assert.equal(neighbours(atlas, 'openai').length, atlas.byId.get('openai').degree)
  assert.deepEqual(markNames('Nvidia backs xAI.', [atlas.byId.get('nvidia'), atlas.byId.get('xai-spacexsi')]).filter((p) => p.name).map((p) => p.text), ['Nvidia', 'xAI'])
})
test('each link goes on one side of a company page', () => {
  const l = data.links.find((l) => l.type === 'investment' && l.from === 'amazon' && l.to === 'anthropic')
  assert.deepEqual([sideOf(l, 'anthropic'), sideOf(l, 'amazon')], ['investors', 'out'])
  assert.equal(sideOf(data.links.find((l) => l.type === 'partnership'), 'x'), 'beside')
})
test('every category has a colour', () => { for (const c of data.companies) assert.ok(GROUPS[c.group], c.group) })

const has = (type, from, to) => data.links.some((l) => l.type === type && l.from === from && l.to === to)
test('home page headlines agree with the links under them', () => {
  const both = buildStory(atlas, 'both'), shared = both.columns[1][0].ids
  assert.equal(both.title, `${shared.length} investors have backed both OpenAI and Anthropic`)
  for (const id of shared) assert.ok(has('investment', id, 'openai') && has('investment', id, 'anthropic'), id)
  const nvidia = buildStory(atlas, 'nvidia'), [deals, , rest] = nvidia.columns.map((c) => c[0].ids)
  assert.match(nvidia.title, new RegExp(`funded ${deals.length + rest.length} companies, and has deals with ${deals.length} of`))
  assert.equal(deals.length + rest.length, data.links.filter((l) => l.type === 'investment' && l.from === 'nvidia').length)
  const china = buildStory(atlas, 'china'), labs = china.columns[1][0].ids
  assert.match(china.title, /^Tencent has backed all \d+ of these Chinese AI labs$/)
  for (const id of labs) assert.ok(has('investment', 'tencent', id), id)
  assert.match(buildStory(atlas, 'map').text, /^\d+ of the \d+ investors/)
})
for (const { id } of STORIES) test(`the "${id}" picture is complete and nothing overlaps`, () => {
  const story = buildStory(atlas, id), lead = leadQuote(atlas, evidence, story.lead)
  assert.ok(lead?.item.quote.includes(story.lead.has), 'lead quote')
  for (const l of story.lines) for (const x of l.links) assert.ok(x.evidence.length)
  for (const [columns, width, narrow] of [[story.columns, 900, false], [story.narrow, 343, true]]) {
    const v = layoutFlow({ columns, lines: story.lines }, width, narrow)
    assert.equal(v.paths.length, story.lines.length)
    for (const n of v.nodes) {
      assert.ok(n.x >= 0 && n.x + n.w <= width && n.y >= 0 && n.y + n.h <= v.height, n.id)
      for (const m of v.nodes) if (m !== n) assert.ok(n.x + n.w <= m.x || m.x + m.w <= n.x || n.y + n.h <= m.y || m.y + m.h <= n.y, `${n.id} / ${m.id}`)
    }
  }
})
test('valuations beside the picture are the latest ones and have a source', () => {
  for (const { id } of STORIES) for (const x of worthOf(atlas, buildStory(atlas, id))) {
    const all = data.series[x.company.id].valuation
    assert.equal(x.date, all.map((v) => v.date).sort().at(-1), x.company.id)
    assert.match(x.source, /^https?:/)
  }
})
test('dots on a line move from the investor to the company it backed', () => {
  const story = buildStory(atlas, 'map'), v = layoutFlow(story, 900, false), at = new Map(v.nodes.map((n) => [n.id, n.x]))
  for (const p of v.paths.filter((p) => p.kind === 'money')) assert.equal(p.back, at.get(p.links[0].from) > at.get(p.links[0].to), p.key)
})
test('arms move but never stretch, leave the body or go off the page', () => {
  for (const [rig, box] of [[single, { x: 0, y: 0, ...SIZE }], [world, WORLD]]) rig.rest.forEach((rest, arm) => { for (let time = 0; time < 40; time += 0.7) {
    const line = rig.pose(arm, time)
    assert.deepEqual([line[0].x, line[0].y], [rest[0].x, rest[0].y])
    for (const p of line) assert.ok(p.x > box.x - 60 && p.x < box.x + box.w + 60 && p.y > -40 && p.y < box.h, `arm ${arm} at ${time}: ${p.x},${p.y}`)
    assert.ok(Math.abs(line.at(-1).s - (rest.length - 2) * 6) < 1)
  } })
  assert.ok(poseBody(3).every((p) => p.r > 0))
})
test('every linked company sits on the arm of its category, and names never overlap', () => {
  const linked = atlas.companies.filter((c) => c.degree)
  const { labels, heads, seats } = layoutWorld(atlas, 1.33, (text, size) => text.length * size * 0.55)
  assert.equal(seats.size, linked.length)
  for (const c of linked) assert.equal(CATEGORIES[seats.get(c.id).arm].group, c.group)
  CATEGORIES.forEach((c, arm) => assert.ok(labels.filter((l) => l.arm === arm).length >= 5, `${c.name} shows too few names`))
  const all = [...heads, ...labels]
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(!touch(a, b), `${a.name} overlaps ${b.name}`)))
})
test('each arm holds one linked company, on its own side, without crossing', () => {
  for (const c of atlas.companies.filter((x) => x.degree)) {
    const ids = [c.id, ...neighbours(atlas, c.id).map((n) => n.company.id)]
    const seen = atlas.companies.filter((x) => x.degree && x !== c).slice(0, 60).concat(c).map((x, i) => ({ id: x.id, side: i % 2 ? 'left' : 'right', y: (i * 37) % 700 - 350 }))
    const arms = choose(ids, seen), used = arms.filter(Boolean).map((a) => a.id)
    assert.equal(new Set(used).size, used.length)
    assert.ok(used.every((id) => ids.includes(id)) && used.includes(c.id))
    for (const side of ['left', 'right']) {
      const on = SIDES[side].map((i) => arms[i]).filter((a) => a?.onPage).map((a) => seen.find((s) => s.id === a.id && s.side === side))
      assert.ok(on.every(Boolean))
      on.slice(1).forEach((s, i) => assert.ok(s.y >= on[i].y))
    }
  }
  HANDS.forEach(([x, y], arm) => { const line = stretch(arm, { x: 700, y: 300 }, 0.5, { x: 700 + x, y: 300 + y }, 2); assert.ok(line.every((p) => Number.isFinite(p.x + p.y + p.tx) && p.r > 0)) })
})
test('every quiz answer is proven by a source, and no wrong answer is right', () => {
  const [both, nvidia, most] = quiz(atlas), funds = (a, b) => atlas.links.some((l) => l.type === 'investment' && l.from === a && l.to === b)
  assert.ok(both.title.startsWith(`${buildStory(atlas, 'both').figure} investors`))
  assert.ok(nvidia.title.includes(` ${buildStory(atlas, 'nvidia').figure} `))
  assert.deepEqual(most.title.match(/\d+/g).slice(0, 2), buildStory(atlas, 'map').text.match(/\d+/g).slice(0, 2))
  for (const r of [both, nvidia, most]) {
    assert.equal(new Set([...r.right, ...r.wrong]).size, 8)
    for (const id of r.right) for (const l of r.proof(id)) assert.ok(l.evidence.some((i) => evidence[i].cited.length || evidence[i].pageUrl), id)
  }
  for (const id of both.right) assert.ok(funds(id, 'openai') && funds(id, 'anthropic'), id)
  for (const id of both.wrong) assert.ok(funds(id, 'openai') !== funds(id, 'anthropic'), id)
  for (const id of nvidia.right) assert.ok(funds('nvidia', id), id)
  for (const id of nvidia.wrong) assert.ok(atlas.byId.has(id) && !funds('nvidia', id), id)
  const top = most.proof(most.right[0]).length
  for (const id of most.wrong) assert.ok(most.proof(id).length < top, id)
})

test('every link has a source, and the chosen pairs connect with quoted proof', () => {
  const all = connected(atlas)
  assert.ok(all.size > 290)
  for (const id of all) for (const n of neighbours(atlas, id)) assert.ok(all.has(n.company.id))
  for (const l of atlas.links) assert.ok(l.evidence.every((i) => evidence[i].cited.length || evidence[i].pageUrl), `${l.from} ${l.to}`)
  for (const [a, b] of PAIRS) {
    const path = findPath(atlas, a, b)
    assert.ok(path.length >= 2 && path.length <= 4, `${a} ${b} ${path.length}`)
    for (const s of path) { const best = proofs(atlas, evidence, s.from, s.to)[0].item; assert.ok(best.quote && (best.cited.length || best.pageUrl), `${s.from} ${s.to}`) }
  }
})

test('the arms hold every linked company, readable and apart', () => {
  for (const unit of [0.8, 1, 1.35, 1.6]) for (const id of ['anthropic', 'openai', 'nvidia', 'boyu-capital', 'tencent', 'microsoft']) {
    const all = sheets(atlas, id, 'mistral-ai', unit), names = all.flat().map((s) => s.id)
    assert.deepEqual(names.toSorted(), neighbours(atlas, id).map((n) => n.company.id).toSorted(), `${id} at ${unit}`)
    if (names.includes('mistral-ai')) assert.ok(all[0].some((s) => s.id === 'mistral-ai'))
    for (const spots of all) for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} ${b.id} at ${unit}`)
  }
  for (const p of landscape(atlas).values()) assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)
})

test('the landing page can answer its question for every company it names', () => {
  assert.equal(PICKS.length, 8)
  assert.deepEqual(LABELS, PICKS.map((id) => shortName(atlas.byId.get(id))))
  for (const id of PICKS) assert.ok(data.links.filter((l) => l.type === 'investment' && l.to === id).length >= 5, id)
})

test('"See all" leads to exactly the investors the landing page counted', () => {
  for (const id of PICKS) {
    const listed = neighbours(atlas, id, atlas.linksOf.get(id).filter((l) => sideOf(l, id) === 'investors')).map((n) => n.company.id)
    assert.deepEqual(listed.toSorted(), backersOf(atlas, id).map((b) => b.id).toSorted(), id)
  }
})

test('the landing page can show a source for every investor, and counts the shared ones right', () => {
  for (const id of PICKS) for (const b of backersOf(atlas, id)) { const p = proofOf(evidence, b.link); assert.ok((p.quote || p.note) && p.sources.length && p.sources.every((s) => s.text && s.url.startsWith('http')), `${b.id} > ${id}`) }
  const count = (from) => PICKS.filter((to) => data.links.some((l) => l.type === 'investment' && l.from === from && l.to === to)).length
  const most = Math.max(...data.companies.map((c) => count(c.id)))
  assert.deepEqual(sharedBackers(atlas).map((b) => b.id).sort(), data.companies.map((c) => c.id).filter((id) => count(id) === most).sort())
})

test('every link has a place on the company page and under one map filter', () => {
  for (const l of data.links) {
    for (const id of [l.from, l.to]) assert.ok(TIES.some((t) => t.id === tieOf(l, id)), l.type)
    assert.equal(LENSES.filter((x) => x.types?.includes(l.type)).length, 1, l.type)
  }
})

test('the biggest backers are counted once per company, and every one has its proof', () => {
  const atlas = buildAtlas(read('atlas.json')), best = topBackers(atlas, 8)
  assert.equal(best.length, 8)
  best.forEach((b, i) => {
    assert.equal(new Set(b.to).size, b.n)
    if (i) assert.ok(best[i - 1].n >= b.n)
    for (const c of b.to) assert.ok(atlas.links.some((l) => l.type === 'investment' && l.from === b.c.id && l.to === c.id && l.evidence.length))
  })
})

test('every connected company belongs to a creature family that says what it stands for', async () => {
  const { KINDS, whoId } = await import('../src/lib/creatures.js')
  const groups = new Set(JSON.parse(readFileSync(new URL('../public/data/atlas.json', import.meta.url))).companies.map((c) => c.group))
  for (const g of groups) assert.ok(KINDS[g]?.family && KINDS[g].why && KINDS[g].species.length, g)
  assert.equal(new Set(Object.keys(KINDS).map(whoId)).size, Object.keys(KINDS).length)
})

test('a funding sentence credits the lead, every named investor, and the right fund', () => {
  for (const id of ['sequoia-capital', 'andreessen-horowitz', 'thrive-capital', 'institutional-venture-partners']) assert.ok(has('investment', id, 'github'), id)
  // CapitalG (once Google Capital) and GV are Alphabet's funds, not Google itself.
  assert.ok(has('investment', 'capitalg', 'duolingo') && has('investment', 'capitalg', 'databricks') && has('investment', 'gv', 'synthesia'))
  for (const id of ['duolingo', 'databricks', 'synthesia']) assert.ok(!has('investment', 'google', id), id)
  assert.ok(has('investment', 'google', 'waymo') && has('investment', 'google', 'hugging-face'))
})
test('no investor named in a funding quote is missing from the data', () => {
  const investors = data.companies.filter((c) => c.group === 'Investors' && c.name.length > 3)
  for (const e of evidence) if (e.type === 'investment' && e.quote) for (const c of investors) {
    if (!e.quote.includes(c.name) || [e.from, e.to].includes(c.id) || corrections.notInvestors[`${c.id}|${e.to}`]) continue
    assert.ok(has('investment', c.id, e.to), `${c.name} > ${e.to}: ${e.quote}`)
  }
})
