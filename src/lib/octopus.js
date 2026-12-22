// The shape of the octopus and how it moves. No drawing here, so tests can use it.
export const SIZE = { w: 1500, h: 1010 }

export const ARMS = [
  { p: [[694, 612], [600, 606], [480, 622], [350, 588], [238, 500], [160, 385], [128, 262]], curl: 1, r: 45, side: -1 },
  { p: [[702, 596], [636, 512], [530, 462], [410, 420], [318, 330], [282, 215], [318, 122]], curl: 1, r: 47, side: 1 },
  { p: [[716, 585], [668, 462], [580, 372], [508, 268], [486, 160], [500, 92]], curl: -1, r: 46, side: -1 },
  { p: [[736, 580], [716, 440], [664, 322], [690, 198], [672, 104]], curl: 1, r: 45, side: 1 },
  { p: [[764, 580], [794, 436], [858, 330], [822, 206], [846, 108]], curl: -1, r: 45, side: -1 },
  { p: [[784, 585], [848, 470], [946, 392], [1012, 288], [1030, 168], [1014, 92]], curl: 1, r: 46, side: 1 },
  { p: [[798, 596], [872, 520], [984, 474], [1106, 424], [1190, 326], [1216, 210], [1176, 124]], curl: -1, r: 47, side: -1 },
  { p: [[806, 612], [904, 610], [1030, 630], [1164, 588], [1272, 500], [1346, 384], [1376, 262]], curl: -1, r: 45, side: 1 },
]

// A smooth curve through the points, cut into even steps, with a curled tip.
export function trace(points, curl = 0, step = 6, tightness = 1) {
  const raw = [], at = (i) => points[Math.max(0, Math.min(points.length - 1, i))]
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    raw.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)))
  }
  raw.push(points.at(-1))
  if (curl) {
    let [x, y] = raw.at(-1), angle = Math.atan2(y - raw.at(-4)[1], x - raw.at(-4)[0])
    for (let k = 0; k < 150; k++) { angle += (curl * 1.6) / (36 - k * 0.19); x += Math.cos(angle) * 1.6 * tightness; y += Math.sin(angle) * 1.6 * tightness; raw.push([x, y]) }
  }
  const out = []; let left = 0
  for (let i = 1; i < raw.length; i++) {
    const [x, y] = raw[i - 1], dx = raw[i][0] - x, dy = raw[i][1] - y, len = Math.hypot(dx, dy)
    for (; left < len; left += step) out.push({ x: x + (dx * left) / len, y: y + (dy * left) / len })
    left -= len
  }
  return out
}

// Adds direction, length and sucker positions to a line of points with radii.
export function finish(line) {
  let s = 0, phase = 0
  for (let i = 0; i < line.length; i++) {
    const p = line[i], a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    if (i) { const d = Math.hypot(p.x - a.x, p.y - a.y); s += d; phase += d / (0.72 * Math.max(2, p.full ?? p.r)) }
    p.tx = (b.x - a.x) / l; p.ty = (b.y - a.y) / l; p.s = s; p.phase = phase
  }
  return line
}

// A set of eight arms that can move. sway is how far they swing.
export function rig(arms, sway = 1) {
  const rest = arms.map((a) => trace(a.p, a.curl))
  const thickness = (arm, t) => arms[arm].r * (1 - t) ** 0.86 + 2.2
  const headings = rest.map((line) => line.slice(1).map((p, i) => Math.atan2(p.y - line[i].y, p.x - line[i].x)))
  // An arm at one moment. Only the angles change, so it bends without stretching.
  // calm 0-1 holds it still, pull bends it towards the cursor, grow 0-1 unrolls it.
  function pose(arm, time, { calm = 0, pull = 0, grow = 1 } = {}) {
    const n = rest[arm].length, mirror = arm < 4 ? 1 : -1, beat = (arm < 4 ? arm : 7 - arm) * 0.8 + (arm < 4 ? 0 : 0.5), still = (1 - calm) * sway
    const line = [{ ...rest[arm][0] }]
    for (let i = 0; i < n - 1; i++) {
      const t = i / (n - 1), tip = Math.max(0, (t - 0.72) / 0.28)
      const wave = 0.13 * t * Math.sin(time * 1.05 - t * 5.5 + beat) + 0.035 * Math.sin(time * 0.43 + beat)
      const angle = headings[arm][i] + mirror * wave * still + pull * sway * t * (1 - 0.6 * tip) + arms[arm].curl * tip * 0.5 * Math.sin(time * 0.7 + beat * 1.7) * still
      const p = line[i], step = i === n - 2 ? 0.01 : 6
      line.push({ x: p.x + Math.cos(angle) * step, y: p.y + Math.sin(angle) * step })
    }
    line.forEach((p, i) => { const t = i / (n - 1); p.full = thickness(arm, t); p.r = p.full * Math.max(0, Math.min(1, (grow * 1.35 - t) / 0.35)) })
    return finish(line)
  }
  return { arms, rest, thickness, pose }
}
export const single = rig(ARMS)

const SHAPE = [[0, 74], [0.1, 86], [0.2, 84], [0.32, 96], [0.5, 152], [0.66, 176], [0.8, 160], [0.91, 112], [0.97, 62], [1, 4]]
const bodyRest = trace([[750, 540], [750, 640], [746, 760], [738, 880], [728, 985]], 0, 5)
const bodyWidth = bodyRest.map((_, i) => {
  const at = (t) => { let k = 1; while (SHAPE[k][0] < t) k++; const [a, x] = SHAPE[k - 1], [b, y] = SHAPE[k], s = (t - a) / (b - a); return k === SHAPE.length - 1 ? y + (x - y) * Math.sqrt(Math.max(0, 1 - s * s)) : x + (y - x) * s }
  const n = bodyRest.length - 1; let sum = 0, c = 0
  for (let k = -4; k <= 4; k++) if (i + k >= 0 && i + k <= n) { sum += at((i + k) / n); c++ }
  return n - i < 5 ? Math.min(sum / c, at(i / n)) : sum / c
})
// The body breathes: the mantle swells and sinks while the head stays put.
export function poseBody(time) {
  const n = bodyRest.length - 1
  return finish(bodyRest.map((p, i) => { const t = i / n, swell = Math.max(0, t - 0.3); return { x: p.x + Math.sin(time * 0.5) * swell * 14, y: p.y + Math.sin(time * 1.3) * swell * 5, r: bodyWidth[i] * (1 + 0.045 * Math.sin(time * 1.3) * Math.min(1, swell * 3)) } }))
}
export const EYES = [[676, 640], [823, 640]]
