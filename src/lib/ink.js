// The engraving itself, drawn on the graphics chip so that it can move.
// A limb is a ribbon that follows a line; the shader rounds it, lights it from
// the upper left, and turns the light into dots, skin and suckers.
const VERTEX = `
attribute vec2 pos; attribute vec2 dir; attribute vec4 a; attribute float slope;
uniform vec4 cam; uniform vec2 size;
varying vec2 P, T; varying vec4 A; varying float K;
void main() { P = pos; T = dir; A = a; K = slope; vec2 q = (pos * cam.z + cam.xy) / size * 2.0 - 1.0; gl_Position = vec4(q.x, -q.y, 0.0, 1.0); }`

const FRAGMENT = `
precision highp float;
varying vec2 P, T; varying vec4 A; varying float K;
uniform float fade, mode, seed, cell, side, tone, unit, blink; uniform vec2 gaze; uniform vec3 torch, spot; uniform vec3 ink, paper;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p) { return vec2(h1(p + 3.7), h1(p + 71.3)); }
float skinCells(vec2 p) { vec2 c = floor(p); float a = 9.0, b = 9.0;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 g = c + vec2(float(i), float(j)); float d = distance(g + h2(g), p); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return b - a; }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.0), f.x), f.y); }
float dots(vec2 p, float b) { p /= 1.9; p.x += 0.5 * mod(floor(p.y), 2.0); float o = 0.0, e = 0.5 / unit;
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec2 id = floor(p - 0.5) + vec2(float(i), float(j)); float d = distance(p, id + 0.5 + (h2(id + seed) - 0.5) * 0.75) * 1.9;
    if (b > 0.07 + 0.17 * h1(id + seed + 9.0)) { float r = 0.26 + 0.86 * min(1.0, b); o = max(o, 1.0 - smoothstep(r - e, r + e, d)); } }
  return o; }
const vec3 L = vec3(-0.48, -0.56, 0.68);
void main() {
  float near = torch.z * exp(-dot(P - torch.xy, P - torch.xy) / 26000.0);
  if (mode > 2.5) { float d = length(A.xy); float o = (1.0 - smoothstep(0.55, 1.0, d)) * A.z; gl_FragColor = vec4(ink * o, o); return; }
  if (mode > 1.5) {
    vec2 q = A.xy; float d = length(q); if (d > 1.0) discard; float r = A.z;
    vec3 n = vec3(q, sqrt(1.0 - d * d)); float b = (0.1 + max(0.0, dot(n, L))) * (0.5 + 0.5 * sin(d * 22.0));
    float o = dots(q * r, b); vec2 g = q - gaze * 0.24; float open = max(0.04, blink), e = 1.4 / (unit * r);
    float iris = length(g / vec2(0.55, 0.42 * open)), pupil = length(g / vec2(0.4, 0.15 * open));
    o = mix(o, 1.0, 1.0 - smoothstep(1.0 - e * 2.0, 1.0 + e * 2.0, iris)); o = mix(o, 0.0, 1.0 - smoothstep(1.0 - e * 3.0, 1.0 + e * 3.0, pupil));
    float edge = 1.0 - smoothstep(1.0 - e * 1.5, 1.0, d); gl_FragColor = vec4(mix(paper, ink, o) * edge, edge); return; }
  float s = A.x, u = A.y, r = A.z; float au = abs(u), aa = 1.0 / (unit * max(r, 1.0));
  if (au > 1.0 + aa || r < 0.4) discard; float cu = clamp(u, -0.999, 0.999), z = sqrt(1.0 - cu * cu);
  vec2 N = vec2(-T.y, T.x); vec3 n = normalize(vec3(N * cu - T * K, z)); float lit = max(0.0, dot(n, L));
  float around = asin(cu) * r, b = 0.1 + 0.95 * pow(lit, 1.25); b += near * (0.25 + 0.75 * z);
  if (mode > 0.5 && s < fade + 4.0) { if (h1(floor(vec2(s, u * r) / 1.9) + seed) > smoothstep(fade * 0.05, fade, s)) discard; }
  b += 0.2 * smoothstep(0.62, 1.0, au) * step(0.0, dot(n.xy, vec2(1.0)));
  float mid = side * (0.5 + 0.2 * sin(s / 85.0 + seed));
  float skin = 0.3 + 0.95 * min(1.0, skinCells(vec2(s, around) / cell + seed) * 2.4); skin *= 0.72 + 0.5 * soft(vec2(s, around) / 31.0 + seed);
  b *= side != 0.0 && abs(u - mid) < 0.42 ? 0.5 : skin; if (au > 0.955) b = max(b, 0.45);
  float o = dots(vec2(s, u * r), b);
  if (side != 0.0) for (int k = 0; k < 2; k++) { float w = float(k), at = mid + (w - 0.5) * 0.5, big = r * 0.27 * (1.0 + 0.16 * near) * smoothstep(30.0, 120.0, s);
    if (big < 0.9 || abs(at) > 0.93) continue; float f = (fract(A.w + w * 0.5) - 0.5) * r * 0.72, flat_ = max(0.34, sqrt(1.0 - at * at)); vec2 q = vec2(f, (u - at) * r / flat_) / big; float d = length(q), e = 0.8 / (unit * big);
    if (d < 1.2) { float ring = smoothstep(0.6 - e, 0.6 + e, d) * (1.0 - smoothstep(1.0 - e, 1.0 + e, d));
      if (big > 4.0) { float ray = abs(fract(atan(q.y, q.x) / 6.2832 * 12.0) - 0.5); ring *= 1.0 - 0.8 * step(0.45, ray) * step(0.68, d) * step(d, 0.95); ring = max(ring, 1.0 - smoothstep(0.045, 0.045 + e, abs(d - 0.36))); }
      o = ring * (0.62 + 0.38 * min(1.0, lit * 1.5 + near)); } }
  float t = tone; if (spot.z > 0.0) t = mix(tone, 1.0, exp(-dot(P - spot.xy, P - spot.xy) / (spot.z * spot.z)));
  float edge = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, au); gl_FragColor = vec4(mix(paper, ink, o * t) * edge, edge);
}`

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
export const INK = '#f4f0e6', PAPER = '#0e0e0d'

export function createInk(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program); gl.useProgram(program)
  const at = {}, u = (name) => (at[name] ??= gl.getUniformLocation(program, name))
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  let offset = 0
  for (const [name, n] of [['pos', 2], ['dir', 2], ['a', 4], ['slope', 1]]) { const i = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, offset); offset += n * 4 }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.uniform3fv(u('ink'), rgb(INK)); gl.uniform3fv(u('paper'), rgb(PAPER))
  const send = (data, shape, count) => { gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW); gl.drawArrays(shape, 0, count) }
  const quads = (list) => {
    const out = []
    for (const [x, y, r, light = 1, depth = r] of list) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]) out.push(x + a * r, y + b * r, 0, 0, a, b, light === null ? depth : light, 0, 0)
    return new Float32Array(out)
  }
  return {
    begin(width, height, cam, torch = [0, 0, 0]) {
      const ratio = Math.min(2, devicePixelRatio || 1), w = Math.round(width * ratio), h = Math.round(height * ratio)
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(u('size'), width, height); gl.uniform4f(u('cam'), cam.x, cam.y, cam.k, 0); gl.uniform1f(u('unit'), cam.k * ratio); gl.uniform3fv(u('torch'), torch); gl.uniform3f(u('spot'), 0, 0, 0)
    },
    // line: points with x, y, tx, ty, s (length so far), r (radius), phase (sucker count so far)
    limb(line, { seed, cell = 7, side = 0, tone = 1, body = false, fade = 74, spot = [0, 0, 0] }) {
      if (line.length < 2) return
      const data = new Float32Array(line.length * 18); let k = 0
      for (let i = 0; i < line.length; i++) {
        const p = line[i], a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], slope = Math.max(-3, Math.min(3, (b.r - a.r) / (b.s - a.s || 1)))
        for (const e of [-1.04, 1.04]) { data[k++] = p.x - p.ty * e * p.r; data[k++] = p.y + p.tx * e * p.r; data[k++] = p.tx; data[k++] = p.ty; data[k++] = p.s; data[k++] = e; data[k++] = p.r; data[k++] = p.phase; data[k++] = slope }
      }
      gl.uniform1f(u('mode'), body ? 1 : 0); gl.uniform1f(u('fade'), fade); gl.uniform1f(u('seed'), seed); gl.uniform1f(u('cell'), cell); gl.uniform1f(u('side'), side); gl.uniform1f(u('tone'), tone); gl.uniform3fv(u('spot'), spot)
      send(data, gl.TRIANGLE_STRIP, line.length * 2)
    },
    eye(x, y, r, gaze, blink) { gl.uniform1f(u('mode'), 2); gl.uniform1f(u('seed'), 5); gl.uniform2fv(u('gaze'), gaze); gl.uniform1f(u('blink'), blink); send(quads([[x, y, r, null]]), gl.TRIANGLES, 6) },
    // Specks drifting in the water: [x, y, radius, brightness]
    specks(list) { if (list.length) { gl.uniform1f(u('mode'), 3); send(quads(list), gl.TRIANGLES, list.length * 6) } },
    end() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}
