// A living octopus on a canvas: remembers how each arm is held, where it looks
// and when it last blinked. Pages decide what to light up and where to look from.
import { createInk } from './ink.js'
import { EYES, poseBody } from './octopus.js'

export const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : 1 - (1 - t) ** 3)
const dust = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.5, v: 4 + Math.random() * 9, p: Math.random() * 6 }))

export function createCreature(canvas, rig, still, print = null) {
  const pen = createInk(canvas, print)
  if (!pen) return null
  const { arms } = rig, calm = arms.map(() => 0), pull = arms.map(() => 0), tone = arms.map(() => 1), gaze = [0, 0], lag = arms.map(() => 0)
  let before = performance.now(), blinkAt = before + 2500, light = 0, time = 0, soft = 1, flinch = 0, spot = null
  const it = {
    lines: rig.rest.map((_, i) => rig.pose(i, 2)),
    // held, also: arms to keep still. tones: brightness wanted for each arm.
    // near: how close the pointer is to each arm's name, 0-1. At 1 the arm stops where it is.
    move(now, { mouse = null, held = null, also = null, tones = null, near = null, born = 0, startle = 0 }) {
      const dt = Math.min(0.05, (now - before) / 1000)
      before = now; spot = mouse; time = still ? 2 : now / 1000; soft = still ? 1 : 1 - Math.exp(-dt * 6)
      flinch = still ? 0 : Math.max(0, 1 - (now - startle) / 900) * Math.min(1, (now - startle) / 90)
      light += ((mouse ? 0.5 : 0) - light) * soft
      it.lines = arms.map((_, i) => {
        const mine = held === i || also === i, line = it.lines[i], tip = line[Math.floor(line.length * 0.72)]
        const free = 1 - (near?.[i] ?? 0)
        let want = 0
        lag[i] += dt * (1 - free)
        if (mouse && !mine && !still) { const dx = mouse.x - tip.x, dy = mouse.y - tip.y, far = Math.hypot(dx, dy); want = ((tip.tx * dy - tip.ty * dx) / (far + 60)) * 0.42 * Math.exp(-((far / 300) ** 2)) }
        calm[i] += ((mine ? 0.9 : 0) - calm[i]) * soft * free
        if (!mine) pull[i] += (want - pull[i]) * soft * 0.5 * free
        tone[i] += ((tones ? tones[i] : 1) - tone[i]) * soft
        const grow = still ? 1 : ease((now - born - (i < 4 ? i : 7 - i) * 90) / 1500) * (1 - 0.45 * flinch)
        return rig.pose(i, still ? time : time - lag[i], { calm: calm[i], pull: pull[i], grow })
      })
      return it.lines
    },
    // body: how bright the body is. lids 0-1 closes the eyes.
    draw(now, w, h, view, see = spot, { body = 1, lids = 0 } = {}) {
      pen.begin(w, h, view, spot ? [spot.x, spot.y, light] : [0, 0, 0])
      if (!print) pen.specks(dust.map((d) => [((d.x * w + Math.sin(time * 0.3 + d.p) * 14) - view.x) / view.k, (((d.y * h - time * d.v) % h + h) % h - view.y) / view.k, d.r / view.k, 0.16 + 0.22 * Math.sin(time + d.p) ** 2]))
      for (const i of [0, 7, 1, 6, 2, 5, 3, 4]) pen.limb(it.lines[i], { seed: i * 17 + 3, side: arms[i].side, tone: tone[i] })
      pen.limb(poseBody(time), { seed: 91, cell: 9, body: true, tone: body })
      if (now > blinkAt + 220) blinkAt = now + 2200 + Math.random() * 4200
      const shut = still ? 0 : Math.max(lids, flinch, now > blinkAt ? Math.sin(((now - blinkAt) / 220) * Math.PI) : 0)
      EYES.forEach(([x, y], i) => {
        const dx = see ? see.x - x : 0, dy = see ? see.y - y : 0, far = Math.hypot(dx, dy) + 90
        if (!i) { gaze[0] += (dx / far - gaze[0]) * soft; gaze[1] += (dy / far - gaze[1]) * soft }
        pen.eye(x, y, 27, gaze, 1 - shut)
      })
    },
    // The arm under a point, or null.
    armAt(x, y) {
      let found = null, least = 1
      it.lines.forEach((line, arm) => { for (let i = 0; i < line.length; i += 2) { const p = line[i], d = Math.hypot(p.x - x, p.y - y) / (p.r + 8); if (d < least) { least = d; found = { arm, index: i } } } })
      return found
    },
    end: pen.end,
  }
  return it
}
