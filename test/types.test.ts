// TypeScript can't see inside a JSON file, so this checks that the types describe what is really there.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isQuotation, type Company, type EvidenceRecord, type Link, type LinkType } from '../src/lib/types.ts'

const read = (f: string): unknown => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'))
const { companies, links } = read('atlas.json') as { companies: Company[]; links: Link[] }
const evidence = read('evidence.json') as EvidenceRecord[]
// A Record needs every member, so a new kind of link can't be added to the type and forgotten here.
const KINDS: Record<LinkType, true> = { investment: true, supply: true, partnership: true, acquisition: true, ownership: true, people: true, rival: true, legal: true }

test('companies match their type', () => {
  for (const c of companies) {
    for (const k of ['id', 'name', 'group'] as const) assert.equal(typeof c[k], 'string', c.id)
    assert.ok(Array.isArray(c.names)); assert.equal(typeof c.degree, 'number', c.id)
  }
})
test('links match their type and point at real evidence', () => {
  for (const l of links) { assert.ok(l.type in KINDS, l.type); for (const i of l.evidence) assert.ok(evidence[i]) }
})
test('every record is a quotation or an editorial note, never both and never neither', () => {
  for (const e of evidence) {
    assert.ok(e.type in KINDS, e.type); assert.equal(typeof e.reported, 'boolean'); assert.ok(Array.isArray(e.cited))
    assert.ok(e.year === null || Number.isInteger(e.year))
    assert.notEqual(e.quote === undefined, e.note === undefined, `${e.from} ${e.to}`)
    if (isQuotation(e)) assert.ok(e.quote && e.page && e.pageUrl)
    else assert.ok(e.note && e.cited.length)
  }
})
