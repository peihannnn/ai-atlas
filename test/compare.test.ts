import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compareInvestors, investorsOf } from '../src/lib/compare.ts'
import type { EvidenceRecord, Link } from '../src/lib/types.ts'

// A small, readable slice of the real links. The evidence numbers are placeholders.
const links: Link[] = [
  { type: 'investment', from: 'amazon', to: 'openai', evidence: [0] },
  { type: 'investment', from: 'nvidia', to: 'openai', evidence: [1] },
  { type: 'investment', from: 'softbank', to: 'openai', evidence: [2] },
  { type: 'investment', from: 'amazon', to: 'anthropic', evidence: [3] },
  { type: 'investment', from: 'google', to: 'anthropic', evidence: [4] },
  { type: 'investment', from: 'nvidia', to: 'anthropic', evidence: [5] },
  { type: 'partnership', from: 'nvidia', to: 'openai', evidence: [6] },
  { type: 'partnership', from: 'amd', to: 'openai', evidence: [7] },
  { type: 'investment', from: 'openai', to: 'harvey', evidence: [8] },
]

// Sorted, because this function makes no promise about order.
test('investorsOf finds the investors in OpenAI', () => {
  assert.deepEqual(investorsOf('openai', links).toSorted(), ['amazon', 'nvidia', 'softbank'])
})
test('investorsOf finds the investors in Anthropic', () => {
  assert.deepEqual(investorsOf('anthropic', links).toSorted(), ['amazon', 'google', 'nvidia'])
})

test('compareInvestors sorts investors into three groups and keeps the evidence for each side', () => {
  assert.deepEqual(compareInvestors('openai', 'anthropic', links), {
    shared: [{ id: 'amazon', leftEvidence: [0], rightEvidence: [3] }, { id: 'nvidia', leftEvidence: [1], rightEvidence: [5] }],
    leftOnly: [{ id: 'softbank', leftEvidence: [2], rightEvidence: [] }],
    rightOnly: [{ id: 'google', leftEvidence: [], rightEvidence: [4] }],
  })
})
test('swapping the companies swaps the sides', () => {
  const ids = (list: { id: string }[]) => list.map((x) => x.id).toSorted()
  const a = compareInvestors('openai', 'anthropic', links), b = compareInvestors('anthropic', 'openai', links)
  assert.deepEqual(ids(a.shared), ids(b.shared)); assert.deepEqual(ids(a.leftOnly), ids(b.rightOnly))
  assert.deepEqual(b.shared.find((x) => x.id === 'amazon'), { id: 'amazon', leftEvidence: [3], rightEvidence: [0] })
})
test('a repeated link counts its investor once and keeps all of its evidence', () => {
  const repeated: Link[] = [...links, { type: 'investment', from: 'amazon', to: 'openai', evidence: [0, 9] }]
  const { shared } = compareInvestors('openai', 'anthropic', repeated)
  assert.deepEqual(shared.map((x) => x.id), ['amazon', 'nvidia'])
  assert.deepEqual(shared[0]?.leftEvidence, [0, 9])
})
test('no links, or companies without investors, give empty groups', () => {
  const none = { shared: [], leftOnly: [], rightOnly: [] }
  assert.deepEqual(compareInvestors('openai', 'anthropic', []), none)
  assert.deepEqual(compareInvestors('amd', 'not-a-company', links), none)
  assert.equal(compareInvestors('openai', 'amd', links).leftOnly.length, 3)
})
test('real data: every OpenAI and Anthropic investor, with evidence about the right pair', () => {
  const read = (f: string): unknown => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'))
  const real = (read('atlas.json') as { links: Link[] }).links, records = read('evidence.json') as EvidenceRecord[]
  const { shared, leftOnly, rightOnly } = compareInvestors('openai', 'anthropic', real)
  assert.deepEqual([leftOnly.length, shared.length, rightOnly.length], [9, 19, 35])
  assert.ok(shared.every((x) => x.leftEvidence.length && x.rightEvidence.length))
  for (const x of [...shared, ...leftOnly, ...rightOnly]) for (const [to, list] of [['openai', x.leftEvidence], ['anthropic', x.rightEvidence]] as const)
    for (const i of list) { const r = records[i]; assert.deepEqual([r?.type, r?.from, r?.to], ['investment', x.id, to]) }
})
