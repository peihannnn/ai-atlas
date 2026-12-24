import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildAtlas } from '../src/lib/atlas.js'
import { compareInvestors } from '../src/lib/compare.ts'
import { matchingInvestors } from '../src/lib/filter.ts'
import type { Atlas } from '../src/lib/types.ts'

const atlas = buildAtlas(JSON.parse(readFileSync(new URL('../public/data/atlas.json', import.meta.url), 'utf8'))) as unknown as Atlas
const ids = Object.values(compareInvestors('openai', 'anthropic', atlas.links)).flat().map((x) => x.id)
const match = (words: string, category = '') => { const m = matchingInvestors(atlas, ids, words, category); return m && [...m].sort() }

test('no words and no category means no filter, not an empty result', () => { assert.equal(match(''), null); assert.equal(match('  '), null) })
test('words match part of a name, in any case, and other names', () => {
  assert.deepEqual(match('BLACK'), ['blackrock', 'blackstone'])
  assert.deepEqual(match('a16z'), ['andreessen-horowitz'])
})
test('a category matches only that category, and both conditions must hold', () => {
  assert.equal(match('', 'Investors')?.length, 53)
  assert.deepEqual(match('', 'Big tech'), ['amazon', 'google', 'microsoft', 'samsung'])
  assert.deepEqual(match('am', 'Big tech'), ['amazon', 'samsung'])
  assert.deepEqual(match('amazon', 'Investors'), [])
})
test('only investors in this comparison can match', () => { assert.deepEqual(match('OpenAI'), []); assert.deepEqual(match('zzz'), []) })
