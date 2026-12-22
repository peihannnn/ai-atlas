// The whole industry as one octopus: each arm is a category, and its companies
// sit along it, best connected nearest the tip. No browser code here.
import { rig } from './octopus.js'

export const WORLD = { x: -230, y: 0, w: 1960, h: 1010 }
export const CATEGORIES = [
  { slug: 'investors', group: 'Investors', name: 'Investors', says: 'Funds and firms that put money into the others' },
  { slug: 'big-tech', group: 'Big tech', name: 'Big tech', says: 'Large companies that fund, buy, supply and compete' },
  { slug: 'chips', group: 'Chips & hardware', name: 'Chips', says: 'Makers of the processors and machines AI runs on' },
  { slug: 'ai-labs', group: 'Model labs', name: 'AI labs', says: 'Companies that build the models' },
  { slug: 'cloud', group: 'Cloud & data', name: 'Cloud and data', says: 'Computing power, data and developer tools' },
  { slug: 'apps', group: 'Applications', name: 'Apps', says: 'Products people and businesses use directly' },
  { slug: 'robotics', group: 'Robotics & vehicles', name: 'Robotics', says: 'Robots, drones and self-driving vehicles' },
  { slug: 'other', group: 'Other AI', name: 'Other AI', says: 'AI companies that fit none of the other groups' },
]
export const world = rig([
  { p: [[694, 606], [570, 614], [390, 606], [190, 556], [20, 462], [-98, 350], [-142, 222]], curl: 1, r: 47, side: -1 },
  { p: [[702, 594], [612, 528], [452, 486], [282, 424], [150, 320], [88, 205], [112, 132]], curl: 1, r: 48, side: 1 },
  { p: [[716, 584], [660, 470], [540, 388], [404, 300], [330, 200], [336, 122]], curl: 1, r: 47, side: -1 },
  { p: [[736, 578], [712, 440], [622, 336], [562, 226], [580, 128]], curl: 1, r: 46, side: 1 },
  { p: [[764, 578], [796, 436], [882, 332], [938, 228], [918, 136]], curl: -1, r: 46, side: -1 },
  { p: [[784, 584], [846, 474], [962, 384], [1098, 304], [1172, 206], [1166, 120]], curl: -1, r: 47, side: 1 },
  { p: [[798, 594], [892, 524], [1050, 490], [1216, 428], [1350, 326], [1414, 212], [1388, 134]], curl: -1, r: 48, side: -1 },
  { p: [[806, 606], [930, 616], [1112, 602], [1312, 558], [1482, 458], [1600, 346], [1642, 226]], curl: -1, r: 47, side: 1 },
], 0.55)

export const shortName = (c) => c.name.replace(/ \(.*/, '')
export const members = (atlas, group) => atlas.companies.filter((c) => c.group === group && c.degree).sort((a, b) => b.degree - a.degree || a.name.localeCompare(b.name))

// How far each point of each arm has swung at moments spread over the motion.
const swings = Array.from({ length: 16 }, (_, k) => world.rest.map((line, arm) => world.pose(arm, 3 + k * 1.7).map((p, i) => [p.x - line[i].x, p.y - line[i].y])))
// Do two names, each riding on its own arm, ever touch?
export function touch(a, b, pad = 0, gap = 1) {
  const over = (dx, dy) => a.x + dx < b.x + b.w + pad && b.x < a.x + dx + a.w + pad && a.y + dy < b.y + b.h + gap && b.y < a.y + dy + a.h + gap
  if (a.arm === b.arm && Math.abs(a.index - b.index) < 12) return over(0, 0)
  if (Math.abs(a.y - b.y) > 160 || a.x > b.x + b.w + 160 || b.x > a.x + a.w + 160) return false
  const at = (n, s) => (n.arm == null ? [0, 0] : s[n.arm][n.index])
  return over(0, 0) || swings.some((s) => { const p = at(a, s), q = at(b, s); return over(p[0] - q[0], p[1] - q[1]) })
}

// Names per arm on the landing page. The rest are in the arm's own list.
const MOST = 9

// Places a heading at each tip, then as many names as fit beside each arm.
// unit is how many drawing units one screen pixel takes, so type keeps its size.
export function layoutWorld(atlas, unit, measure, reserved = []) {
  const { rest, thickness } = world, placed = [...reserved], labels = [], seats = new Map()
  const blocks = (b) => placed.some((p) => touch(b, p, 12 * unit, 7 * unit))
  const onArm = (b, own) => rest.some((line, arm) => { for (let i = 0; i < line.length; i += 2) { const p = line[i], r = thickness(arm, i / line.length) + (arm === own ? 1 : 20); if (p.x > b.x - r && p.x < b.x + b.w + r && p.y > b.y - r && p.y < b.y + b.h + r && Math.hypot(p.x - Math.max(b.x, Math.min(b.x + b.w, p.x)), p.y - Math.max(b.y, Math.min(b.y + b.h, p.y))) < r) return true } return false })
  const heads = CATEGORIES.map((c, arm) => {
    const tip = rest[arm].slice(Math.floor(rest[arm].length * 0.7)), left = Math.min(...tip.map((p) => p.x)), right = Math.max(...tip.map((p) => p.x)), top = Math.min(...tip.map((p) => p.y))
    const count = members(atlas, c.group).length, w = (Math.max(measure(c.name, 21, 650), measure(`${count} companies`, 13, 400)) + 8) * unit, h = 46 * unit
    const head = { ...c, arm, count, w, h, x: (left + right) / 2 - w / 2, y: Math.max(2, top - h - 12), index: rest[arm].length - 40 }
    placed.push(head)
    return head
  })
  const queues = CATEGORIES.map((c) => members(atlas, c.group)), misses = CATEGORIES.map(() => 0), shown = CATEGORIES.map(() => 0)
  queues.forEach((list, arm) => list.forEach((c, i) => seats.set(c.id, { arm, index: Math.round(rest[arm].length * (0.88 - (0.62 * i) / list.length)) })))
  // Arms take turns, so a crowded one cannot use up its neighbour's room.
  for (let turn = 0; turn < 40; turn++) queues.forEach((list, arm) => {
    const c = list[turn]
    if (!c || misses[arm] > 30 || shown[arm] >= MOST) return
    const tier = turn < 2 ? 1 : turn < 4 ? 2 : 3, name = shortName(c), size = [0, 18, 14.5, 13][tier]
    const w = (measure(name, size, tier < 3 ? 600 : 400) + 13) * unit, h = [0, 38, 19, 17][tier] * unit, line = rest[arm]
    // Next to the arm if there is room, otherwise further out on a fine line.
    for (const out of [0, 14, 30, 60, 100]) for (let index = Math.floor(line.length * 0.9); index > line.length * 0.16; index--) {
      const p = line[index], edge = thickness(arm, index / line.length), gap = edge + 5 + out
      for (const right of arm < 4 ? [false, true] : [true, false]) {
        const b = { x: right ? p.x + gap : p.x - gap - w, y: p.y - (tier === 1 ? 11 * unit : h / 2), w, h, arm, index }
        if (b.x < WORLD.x + 6 || b.x + w > WORLD.x + WORLD.w - 6 || b.y < 0 || blocks(out ? { ...b, x: right ? b.x - out : b.x, w: w + out } : b) || onArm(b, arm)) continue
        const label = { ...b, lead: out, c, name, tier, right, arm, index, size: size * unit }
        placed.push(label); labels.push(label); shown[arm]++; seats.set(c.id, { arm, index, label: true })
        return
      }
    }
    misses[arm]++
  })
  return { heads, labels, seats }
}
