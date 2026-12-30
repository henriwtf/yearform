// A shape puts one upright piece per day on the ground. A piece is a footprint of four
// corners [x, z], a floor and a height. Pieces never touch, the tests check every pair.
const { PI, sin, cos, hypot } = Math, TAU = 2 * PI;

// tilt: how far the camera looks down. yaw: how far it stands to the side. far: its distance.
// wide: depth of a piece. tall: height of a very busy day. hole: free place for the total.
export const shapes = {
  ring: { tilt: 0.56, yaw: 0, far: 46, wide: 0.92, tall: 2.6, hole: [0, 0], path: (t) => { const a = PI / 2 + 0.05 + (TAU - 0.1) * t; return [12.2 * cos(a), 0, 8.4 * sin(a)]; } },
  infinity: { tilt: 0.62, yaw: 0, far: 46, wide: 1, tall: 2.1, hole: [-6.3, -0.6], path: (t) => { const a = PI / 2 + 0.17 + (TAU - 0.34) * t; return [11.2 * cos(a), 0, 5.6 * sin(2 * a)]; } },
  spiral: { tilt: 0.72, yaw: 0, far: 46, wide: 0.95, tall: 1.7, hole: [0, 0], path: (t) => { const a = PI / 2 + TAU * 2 * t, r = 4.6 + 7.4 * t; return [1.4 * r * cos(a), 0, r * sin(a)]; } },
  river: { tilt: 0.6, yaw: 0, far: 46, wide: 1.3, tall: 3, path: (t) => [-11.5 + 23 * t, 0, 3.4 * sin(t * TAU * 1.5)] },
  skyline: { tilt: 0.56, yaw: 0.5, far: 46, tall: 3.4, grid: 0.44 },
};

const GAP = 0.24; // free space between two days, as a share of one day
const MONTH = 1.5; // extra space in front of a new month, in days

export function build(days, shape) {
  const height = (d) => (d.n ? 0.2 + shape.tall * d.busy : 0.07);
  if (shape.grid) {
    const start = (new Date(days[0].date).getUTCDay() + 6) % 7, weeks = Math.ceil((start + days.length) / 7), g = shape.grid, h = (g * (1 - GAP)) / 2;
    return days.map((d, i) => { const x = (Math.floor((start + i) / 7) - (weeks - 1) / 2) * g, z = (((start + i) % 7) - 3) * g; return { foot: [[x - h, z - h], [x - h, z + h], [x + h, z + h], [x + h, z - h]], at: [x, z], out: [0, 1], floor: 0, top: height(d) }; });
  }
  // Walk along the path in equal steps, with a little more room between two months.
  const N = 6000, line = Array.from({ length: N + 1 }, (_, i) => shape.path(i / N)), len = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]));
  let slot = 0, c = 0;
  const slots = days.map((d, i) => (slot += i && d.date.endsWith("-01") ? 1 + MONTH : i ? 1 : 0)), step = len[N] / (slot + 1);
  const point = (s) => {
    s = Math.min(len[N], Math.max(0, s)); while (c > 0 && len[c] > s) c--; while (c < N - 1 && len[c + 1] < s) c++;
    const u = (s - len[c]) / (len[c + 1] - len[c]), p = line[c].map((v, k) => v + (line[c + 1][k] - v) * u);
    const [a, b] = [line[Math.max(0, c - 3)], line[Math.min(N, c + 4)]], dx = b[0] - a[0], dz = b[2] - a[2], l = hypot(dx, dz);
    return { p, side: [-dz / l, dx / l] };
  };
  return days.map((d, i) => {
    const s = (slots[i] + 0.5) * step, half = (step * (1 - GAP)) / 2, mid = point(s), a = point(s - half), b = point(s + half), w = shape.wide / 2;
    const corner = (q, k) => [q.p[0] + q.side[0] * k * w, q.p[2] + q.side[1] * k * w];
    return { foot: [corner(a, -1), corner(a, 1), corner(b, 1), corner(b, -1)], at: [mid.p[0], mid.p[2]], out: mid.side, floor: mid.p[1], top: mid.p[1] + height(d) };
  });
}

// The line between two footprints: which of the two is on the side of `eye`, and how far they are apart.
export function between(a, b, eye) {
  let best = { gap: -Infinity };
  for (const [p, q, sign] of [[a, b, 1], [b, a, -1]]) {
    const turn = Math.sign(area(p));
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % 4], l = hypot(x2 - x1, z2 - z1), nx = (turn * (z2 - z1)) / l, nz = (-turn * (x2 - x1)) / l;
      const gap = Math.min(...q.map(([x, z]) => (x - x1) * nx + (z - z1) * nz));
      if (gap > best.gap) best = { gap, front: ((eye[0] - x1) * nx + (eye[1] - z1) * nz > 0 ? 1 : -1) * sign };
    }
  }
  return best; // front = 1: b is in front of a
}
const area = (p) => p.reduce((s, [x, z], i) => { const [x2, z2] = p[(i + 1) % p.length]; return s + x * z2 - x2 * z; }, 0);
