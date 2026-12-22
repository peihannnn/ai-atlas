import test from 'node:test'
import assert from 'node:assert/strict'
import { classify, wordRegex } from '../pipeline/classify.mjs'
import { toSentences } from '../pipeline/text.mjs'

// Runs the classifier on a sentence, given each company's name.
function read(text, names, implied = null) {
  const mentions = Object.entries(names).flatMap(([id, n]) => [...text.matchAll(wordRegex(n))].map((m) => ({ id, start: m.index, end: m.index + n.length }))).sort((a, b) => a.start - b.start)
  const hit = classify(text, mentions, 'a', 'b', implied)
  return hit && `${hit.type} ${hit.from}>${hit.to}`
}
const cases = [
  ['a buyer named first', 'In 2023, Acme acquired Bolt for $2 billion.', 'acquisition a>b'],
  ['a buyer named last (passive)', 'Acme was acquired by Bolt in 2026.', 'acquisition b>a'],
  ['an abandoned deal', 'Acme abandoned its proposed acquisition of Bolt.', null],
  ['a stake is not a takeover', 'Acme acquired a 49% stake in Bolt.', 'investment a>b'],
  ['a round led by an investor', 'Acme raised $50 million in a round led by Bolt.', 'investment b>a'],
  ['former staff', 'Acme was founded by former employees of Bolt.', 'people b>a'],
  ['a partnership', 'Acme announced a partnership with Bolt.', 'partnership a>b'],
  ['a firm called Partners', 'Backers of the event were Acme, Valor Equity Partners, Bolt.', null],
  ['sued together', 'Artists filed a lawsuit against Acme, Other and Bolt.', null],
  ['one sues the other', 'Acme sued Bolt over trade secrets.', 'legal a>b'],
  ['no relationship stated', 'Acme and Bolt are both based in Paris.', null],
]
for (const [name, text, want] of cases) test(`classifies ${name}`, () => assert.equal(read(text, { a: 'Acme', b: 'Bolt' }), want))
test('puts the article’s company in when the sentence says "the company"', () => {
  assert.equal(read('In 2024, the company acquired Bolt.', { b: 'Bolt' }, 'a'), 'acquisition a>b')
})
test('keeps footnotes with their sentence and drops markup', () => {
  const [one, two] = toSentences('[[Acme Inc.|Acme]] bought {{nowrap|Bolt}} for $2 billion in 2024.<ref>{{cite web|title=Big deal|url=https://news.test/1|work=[[Reuters]]|date=May 1, 2024}}</ref> It later moved to the U.S. and hired many people.')
  assert.equal(one.text, 'Acme bought Bolt for $2 billion in 2024.')
  assert.deepEqual(one.cited, [{ url: 'https://news.test/1', title: 'Big deal', publisher: 'Reuters', date: 'May 1, 2024' }])
  assert.equal(two.cited.length, 0)
})
