import test from 'node:test'
import assert from 'node:assert/strict'
import { backs, buildAtlas, fundedBy, graphFor, rankFunders, validate } from './atlas.js'

const make = (ties) => buildAtlas({
  companiesCsv: 'id,name,region,status,source\na,A,US,confirmed,https://x.co\nb,B,China,confirmed,https://x.co',
  fundersCsv: 'id,name\nf,Fund\ng,Grant',
  tiesCsv: 'from,to,type,round,status,source\n' + ties.join('\n'),
})
const ok = make([
  'f,a,funding,Series A,confirmed,https://x.co', 'f,a,funding,Series B,confirmed,https://x.co',
  'f,b,funding,Seed,reported,https://x.co', 'g,a,funding,Seed,confirmed,https://x.co',
  'a,b,rival,,confirmed,https://x.co',
])

test('two rounds from one funder are one entry with two ties', () => {
  const list = fundedBy(ok, 'a')
  assert.deepEqual(list.map((x) => [x.node.id, x.ties.length]), [['f', 2], ['g', 1]])
})
test('funders rank by distinct companies, not rounds', () => {
  assert.deepEqual(rankFunders(ok).map((r) => [r.funder.id, r.companies.length]), [['f', 2], ['g', 1]])
  assert.equal(backs(ok, 'f').length, 2)
})
test('shared-only graph hides single-company funders unless kept', () => {
  assert.ok(!graphFor(ok).nodes.some((n) => n.id === 'g'))
  assert.ok(graphFor(ok, { keep: 'a' }).nodes.some((n) => n.id === 'g'))
  assert.equal(graphFor(ok).links.length, 3)
})
test('region filter drops ties to companies outside it', () => {
  const g = graphFor(ok, { region: 'China' })
  assert.deepEqual(g.nodes.map((n) => n.id).sort(), ['b', 'f'])
})
test('validator accepts good data', () => assert.deepEqual(validate(ok), []))
test('validator catches missing source, unknown id and duplicates', () => {
  const bad = make(['f,a,funding,S,confirmed,', 'zzz,a,funding,S,confirmed,https://x.co',
    'g,a,funding,S,confirmed,https://x.co', 'g,a,funding,S,confirmed,https://x.co'])
  const e = validate(bad).join('\n')
  assert.match(e, /missing source/); assert.match(e, /unknown id "zzz"/); assert.match(e, /Duplicate tie/)
})
test('acquirers and the kept company\'s funders are named', () => {
  const a = make(['f,a,funding,S,confirmed,https://x.co', 'g,b,acquisition,,confirmed,https://x.co'])
  const named = (opts) => graphFor(a, opts).nodes.filter((n) => n.named).map((n) => n.id)
  assert.ok(named().includes('g'))
  assert.ok(named({ keep: 'a' }).includes('f'))
  assert.ok(!named({ sharedOnly: false }).includes('f'))
})
