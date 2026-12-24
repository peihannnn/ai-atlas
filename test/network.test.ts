import test from 'node:test'
import assert from 'node:assert/strict'
import { curve, layoutNetwork, type Label } from '../src/lib/network.ts'

const some = (prefix: string, n: number, width = 120): Label[] => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `${prefix}${i}`, width }))
const company = { left: 100, right: 140 }

test('a curve starts and ends exactly where it is told', () => {
  assert.equal(curve(0, 10, 100, 50), 'M0 10C50 10 50 50 100 50')
})
test('shared investors get two connections, the others one, each to the right company', () => {
  const { connections } = layoutNetwork(1280, { leftOnly: some('l', 2), shared: some('s', 3), rightOnly: some('r', 4) }, company)
  const sides = (p: string) => connections.filter((c) => c.investorId.startsWith(p)).map((c) => c.side)
  assert.deepEqual(sides('l'), ['left', 'left']); assert.deepEqual(sides('r'), Array(4).fill('right'))
  assert.deepEqual(sides('s'), ['left', 'right', 'left', 'right', 'left', 'right'])
})
test('nothing leaves the page or touches its neighbours, even with long names and long lists', () => {
  for (const width of [1020, 1200, 1280]) {
    const { labels, height, companies } = layoutNetwork(width, { leftOnly: some('l', 9, 210), shared: some('s', 19, 220), rightOnly: some('r', 54, 265) }, company)
    for (const l of labels) { assert.ok(l.x >= 0 && l.x + l.width <= width, `${l.id} at ${width}`); assert.ok(l.y > 0 && l.y < height) }
    const right = (g: string) => Math.max(...labels.filter((l) => l.group === g).map((l) => l.x + l.width)), left = (g: string) => Math.min(...labels.filter((l) => l.group === g).map((l) => l.x))
    assert.ok(right('leftOnly') < companies.left.x); assert.ok(companies.right.x + company.right < left('rightOnly'))
    assert.ok(companies.left.x + company.left < left('shared'), `left company at ${width}`); assert.ok(right('shared') < companies.right.x, `right company at ${width}`)
  }
})
test('empty groups still give a drawing', () => {
  const d = layoutNetwork(1280, { leftOnly: [], shared: [], rightOnly: [] }, company)
  assert.deepEqual(d.connections, []); assert.ok(Number.isFinite(d.height) && Number.isFinite(d.headings.shared.y))
})
test('shared lines run straight to the edge of the column before they bend', () => {
  const shared = [{ id: 'short', name: 'short', width: 40 }, { id: 'long', name: 'long', width: 240 }]
  const { labels, connections } = layoutNetwork(1360, { leftOnly: some('l', 3), shared, rightOnly: some('r', 3) }, company)
  const long = labels.find((l) => l.id === 'long')!
  for (const c of connections.filter((c) => c.investorId === 'short')) {
    const bend = Number(c.path.match(/L([\d.]+)/)![1])
    assert.ok(c.side === 'left' ? bend < long.x : bend > long.x + long.width)
  }
})
test('a drawing says when its curves have too little room', () => {
  const at = (width: number, name: number) => layoutNetwork(width, { leftOnly: some('l', 9, 150), shared: some('s', 19, name), rightOnly: some('r', 35, 280) }, company).readable
  assert.equal(at(1360, 220), true); assert.equal(at(1020, 220), false)
  // The same window can fit short names and not long ones.
  assert.equal(at(1130, 90), true); assert.equal(at(1130, 240), false)
})
