// Checks the published database itself. The site won't deploy if one fails.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildAtlas, findPath, markNames, neighbours, search, visibleLinks } from '../src/lib/atlas.js'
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
  const has = (type, from, to) => data.links.some((l) => l.type === type && l.from === from && l.to === to)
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
