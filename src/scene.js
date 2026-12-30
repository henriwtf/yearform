// The 3D part: camera, sun, shadows and the order from back to front.
import { mix, toHex, toLab } from "./colors.js";
import { between, build } from "./shapes.js";

export const W = 1200, CELL = 6;
const TALL = 424, TOP = 34;
const SUN = (() => { const v = [-0.52, 0.72, 0.46], l = Math.hypot(...v); return v.map((c) => c / l); })();
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const f1 = (v) => String(Math.round(v * 10) / 10);
const poly = (points) => `M${points.map((p) => p.map(f1).join(" ")).join("L")}z`;

function camera({ tilt, yaw, far }, middle) {
  const [cy, sy, ct, st] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt)];
  return {
    // The eye in world coordinates, and a function from the world to the picture.
    eye: [-sy * ct * far, middle + st * far, cy * ct * far],
    see: ([x, y, z]) => { const a = x * cy + z * sy, b = -x * sy + z * cy, c = y - middle, depth = far / (far - (c * st + b * ct)); return [a * depth, (c * ct - b * st) * depth]; },
  };
}

// Is this point in the sun, or does another piece stand in the way?
function sunny(p, pieces, self) {
  for (let j = 0; j < pieces.length; j++) {
    const q = pieces[j];
    if (j === self || q.top <= p[1]) continue;
    let from = 0, to = (q.top - p[1]) / SUN[1];
    const reach = to * Math.hypot(SUN[0], SUN[2]) + q.size;
    if (Math.abs(q.at[0] - p[0]) > reach || Math.abs(q.at[1] - p[2]) > reach) continue;
    from = Math.max(0, (q.floor - p[1]) / SUN[1]);
    for (let i = 0; i < 4 && from < to; i++) {
      const [nx, nz, off] = q.edges[i], speed = nx * SUN[0] + nz * SUN[2], dist = off - nx * p[0] - nz * p[2];
      if (Math.abs(speed) < 1e-9) { if (dist < 0) to = -1; } else if (speed > 0) to = Math.min(to, dist / speed); else from = Math.max(from, dist / speed);
    }
    if (to - from > 1e-6) return 0;
  }
  return 1;
}

export function sculpt(days, shape, stops, theme) {
  const sorted = days.map((d) => d.n).filter(Boolean).sort((a, b) => a - b), high = Math.max(6, sorted[Math.floor(sorted.length * 0.95)] ?? 0);
  // Square root, so that quiet days stay visible. Days far above the rest still stand out a little.
  const input = days.map((d) => { const v = Math.sqrt(d.n / high); return { ...d, busy: v > 1 ? 1 + 0.3 * (1 - 1 / v) : v }; });
  const pieces = build(input, shape), { eye, see } = camera(shape, Math.max(...pieces.map((p) => p.top)) * 0.4);
  for (const p of pieces) {
    p.size = Math.max(...p.foot.map(([x, z]) => Math.hypot(x - p.at[0], z - p.at[1])));
    p.edges = p.foot.map(([x1, z1], i) => { const [x2, z2] = p.foot[(i + 1) % 4], l = Math.hypot(x2 - x1, z2 - z1), s = (z2 - z1) * (p.at[0] - x1) - (x2 - x1) * (p.at[1] - z1) < 0 ? 1 : -1, nx = (s * (z2 - z1)) / l, nz = (-s * (x2 - x1)) / l; return [nx, nz, nx * x1 + nz * z1]; });
    p.box = [p.floor, p.top].flatMap((y) => p.foot.map(([x, z]) => see([x, y, z])));
  }
  const all = pieces.flatMap((p) => p.box), [x0, x1, y0, y1] = [0, 1].flatMap((k) => [Math.min(...all.map((c) => c[k])), Math.max(...all.map((c) => c[k]))]);
  const scale = Math.min((W - 100) / (x1 - x0), TALL / (y1 - y0)), flat = ([x, y]) => [W / 2 + (x - (x0 + x1) / 2) * scale, TOP + (y1 - y) * scale];
  const at = (p) => flat(see(p)), cols = W / CELL, used = new Uint8Array(cols * 140);
  const mark = ([x, y]) => { const c = Math.floor(x / CELL), r = Math.floor(y / CELL); if (c >= 0 && c < cols && r >= 0 && r < 140) used[r * cols + c] = 1; };

  const empty = toLab(theme.empty);
  pieces.forEach((p, i) => {
    const color = input[i].n ? mix(stops, Math.min(1, input[i].busy)) : empty, faces = [], walls = [];
    const face = (corners, normal, top) => {
      const mid = corners.reduce((s, c) => s.map((v, k) => v + c[k] / 4), [0, 0, 0]);
      if (dot(normal, mid.map((v, k) => eye[k] - v)) <= 0) return;
      const inner = (u, v) => [0, 1, 2].map((k) => (corners[0][k] * (1 - u) + corners[1][k] * u) * (1 - v) + (corners[3][k] * (1 - u) + corners[2][k] * u) * v);
      for (let u = 0; u <= 1; u += 0.125) for (let v = 0; v <= 1; v += 0.125) mark(at(inner(u, v)));
      const facing = Math.max(0, dot(normal, SUN));
      let lit = 0;
      if (facing) for (const u of [0.2, 0.8]) for (const v of [0.2, 0.8]) lit += sunny(inner(u, v).map((c, k) => c + normal[k] * 1e-3), pieces, i) / 4;
      const shade = 0.73 + 0.05 * normal[1] + 0.3 * facing * lit;
      const points = corners.map(at);
      if (!top) walls.push(poly(points));
      faces.push(`<path fill="${toHex([color[0] * shade, color[1] * (0.7 + 0.3 * shade), color[2] * (0.7 + 0.3 * shade)])}" d="${poly(points)}"/>`);
    };
    p.foot.forEach(([x1, z1], k) => { const [x2, z2] = p.foot[(k + 1) % 4]; face([[x1, p.top, z1], [x2, p.top, z2], [x2, p.floor, z2], [x1, p.floor, z1]], [p.edges[k][0], 0, p.edges[k][1]]); });
    face(p.foot.map(([x, z]) => [x, p.top, z]), [0, 1, 0], true);
    p.screen = p.box.map(flat);
    p.head = at([p.at[0], p.top, p.at[1]]);
    p.svg = `<g style="--i:${i}"><title>${days[i].date}: ${days[i].n}</title>${faces.join("")}${walls.length && p.top - p.floor > 0.3 ? `<path fill="url(#a)" d="${walls.join("")}"/>` : ""}</g>`;
  });
  const shadow = pieces.map((p) => poly(hull([p.floor, p.top].flatMap((y) => p.foot.map(([x, z]) => at([x - (SUN[0] / SUN[1]) * y, 0, z - (SUN[2] / SUN[1]) * y])))))).join("");
  const ground = ([x, z], y = 0) => at([x, y, z]);
  return { pieces, order: sort(pieces, eye), eye, shadow, ground, taken: ([x, y]) => used[Math.floor(y / CELL) * cols + Math.floor(x / CELL)] === 1, bottom: TOP + (y1 - y0) * scale };
}

function hull(points) {
  const p = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); };
  return [...half(p), ...half(p.reverse())];
}

// Back to front. Two pieces that overlap in the picture are compared exactly, by the line that separates them on the ground.
export function sort(pieces, eye) {
  const box = pieces.map(({ screen }) => [0, 1].flatMap((k) => [Math.min(...screen.map((c) => c[k])), Math.max(...screen.map((c) => c[k]))])), behind = pieces.map(() => []);
  for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
    const a = box[i], b = box[j];
    if (a[0] >= b[1] || b[0] >= a[1] || a[2] >= b[3] || b[2] >= a[3]) continue;
    if (between(pieces[i].foot, pieces[j].foot, [eye[0], eye[2]]).front > 0) behind[j].push(i); else behind[i].push(j);
  }
  const done = new Uint8Array(pieces.length), out = [];
  const visit = (i) => { if (done[i]) return; done[i] = 1; behind[i].forEach(visit); out.push(i); };
  pieces.map((p, i) => [(p.at[0] - eye[0]) ** 2 + (p.at[1] - eye[2]) ** 2, i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => visit(i));
  return out;
}
