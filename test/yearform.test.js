import assert from "node:assert/strict";
import { test } from "node:test";
import { mix, palettes, ramp, themes, toHex, toLab } from "../src/colors.js";
import { fetchYear, fromPage, summary } from "../src/data.js";
import { render } from "../src/render.js";
import { sculpt } from "../src/scene.js";
import { between, build, shapes } from "../src/shapes.js";

const year = (count, n = () => 0, end = Date.UTC(2026, 11, 30)) => Array.from({ length: count }, (_, i) => ({ date: new Date(end - (count - 1 - i) * 864e5).toISOString().slice(0, 10), n: n(i) }));
const noise = (seed) => (i) => { const v = Math.abs(Math.sin(i * 12.9898 * seed) * 43758.5453) % 1; return v < 0.25 ? 0 : Math.floor(v ** 4 * 90); };
const years = { empty: year(365), one: year(368, (i) => (i === 200 ? 1 : 0)), full: year(371, () => 40), wild: year(366, noise(1)), other: year(368, noise(2), Date.UTC(2027, 1, 28)), spike: year(365, (i) => (i === 100 ? 5000 : 2)) };
const texts = (svg) => [...svg.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]);
const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

for (const shape of Object.keys(shapes)) {
  test(`${shape}: no two days touch`, () => {
    for (const days of Object.values(years)) {
      const pieces = build(days.map((d) => ({ ...d, busy: 1.3 })), shapes[shape]);
      let least = Infinity;
      for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) least = Math.min(least, between(pieces[i].foot, pieces[j].foot, [0, 0]).gap);
      assert.ok(least > 0.01, `closest pair is ${least} apart`);
    }
  });

  test(`${shape}: nothing is drawn over something that stands in front of it`, () => {
    for (const days of [years.wild, years.other, years.full]) {
      const { pieces, order, eye } = sculpt(days, shapes[shape], ramp().map(toLab), themes.dark), rank = [];
      order.forEach((i, k) => (rank[i] = k));
      assert.equal(new Set(order).size, days.length);
      const box = pieces.map(({ screen }) => [0, 1].flatMap((k) => [Math.min(...screen.map((c) => c[k])), Math.max(...screen.map((c) => c[k]))]));
      for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
        const a = box[i], b = box[j];
        if (a[0] >= b[1] || b[0] >= a[1] || a[2] >= b[3] || b[2] >= a[3]) continue;
        assert.equal(rank[j] > rank[i], between(pieces[i].foot, pieces[j].foot, [eye[0], eye[2]]).front > 0, `${days[i].date} and ${days[j].date}`);
      }
    }
  });

  test(`${shape}: complete, well formed and inside the picture`, () => {
    for (const days of Object.values(years)) {
      const svg = render({ login: "someone", days }, { shape }), open = [];
      assert.equal(svg.match(/<title>\d{4}-\d\d-\d\d: \d+<\/title>/g).length, days.length);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
      for (const [, close, name, self] of svg.matchAll(/<(\/?)([a-z]+)[^>]*?(\/?)>/gi)) { if (self) continue; if (close) assert.equal(open.pop(), name); else open.push(name); }
      assert.deepEqual(open, []);
      const height = +svg.match(/viewBox="0 0 1200 (\d+)"/)[1];
      for (const [, d] of svg.match(/<g class="p">.*?<g class="t">/)[0].matchAll(/ d="([^"]+)"/g)) for (const [, x, y] of d.matchAll(/([\d.-]+) ([\d.-]+)/g)) assert.ok(+x >= 0 && +x <= 1200 && +y >= 0 && +y <= height, `${x} ${y}`);
    }
  });

  test(`${shape}: every month and the record day have a label, and none overlap`, () => {
    for (const key of ["wild", "other", "spike"]) {
      const svg = render({ login: "someone", days: years[key] }, { shape, stats: false }), found = texts(svg);
      for (const m of names) assert.equal(found.filter((x) => x === m).length, 1, `${key} ${m}`);
      const box = [...svg.matchAll(/<text class="([bm])" x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]+)</g)].map((m) => ({ x: +m[2], y: +m[3], w: m[1] === "b" ? m[4].length * 9.5 : 30 }));
      assert.equal(box.length, 13);
      box.forEach((a, i) => box.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= 16)));
    }
  });
}

// Two convex outlines are apart if a line along one of their sides separates them.
const apart = (a, b) => [a, b].some((p) => p.some(([x1, y1], i) => { const [x2, y2] = p[(i + 1) % p.length], side = (q) => q.map(([x, y]) => (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)), [s, o] = [side(p), side(q2(p, a, b))]; return Math.max(...s) <= Math.min(...o) + 1e-9 || Math.min(...s) >= Math.max(...o) - 1e-9; }));
const q2 = (p, a, b) => (p === a ? b : a);

test("a month is never closer to the days of another month", () => {
  for (const shape of Object.keys(shapes)) for (const key of ["wild", "other", "full"]) {
    const days = years[key], svg = render({ login: "someone", days }, { shape }), { pieces, ground } = sculpt(days, shapes[shape], ramp().map(toLab), themes.dark);
    for (const [, x, y, value] of svg.matchAll(/<text class="m" x="([\d.]+)" y="([\d.]+)" text-anchor="middle">([A-Z][a-z]{2})</g)) {
      const far = pieces.map((p) => { const q = ground(p.at, p.floor); return Math.hypot(q[0] - x, q[1] - (y - 6)); }), next = days[far.indexOf(Math.min(...far))];
      assert.equal(names[+next.date.slice(5, 7) - 1], value, `${shape} ${key}`);
    }
  }
});

test("no text stands on a day", () => {
  for (const shape of Object.keys(shapes)) for (const key of ["wild", "other", "full", "spike", "one"]) {
    const svg = render({ login: "someone", days: years[key] }, { shape }), [, art] = svg.match(/<g class="p">(.*?)<g class="t">/);
    const faces = [...art.matchAll(/<path fill="#[^"]+" d="M([^"]+)z"/g)].map((m) => m[1].split("L").map((p) => p.split(" ").map(Number)));
    for (const [, cls, x, y, value] of svg.matchAll(/<text class="([bmn])" x="([\d.]+)" y="([\d.]+)" text-anchor="middle">([^<]+)</g)) {
      const w = value.length * { b: 9, m: 8, n: 34 }[cls], h = { b: 13, m: 11, n: 48 }[cls], box = [[+x - w / 2, +y], [+x + w / 2, +y], [+x + w / 2, +y - h], [+x - w / 2, +y - h]];
      for (const f of faces) assert.ok(apart(box, f), `${shape} ${key}: ${value}`);
    }
  }
});

test("reads the public calendar page, also out of order and with thousands", () => {
  const html = `<td id="b" data-date="2026-01-02"></td><td data-date="2026-01-01" id="a"></td><td id="c" data-date="2026-01-03"></td>
    <tool-tip id="t" for="a" x>1,204 contributions on January 1st.</tool-tip><tool-tip for="b"></tool-tip><tool-tip id="u" for="c">No contributions on January 3rd.</tool-tip>`;
  assert.deepEqual(fromPage(html), [{ date: "2026-01-01", n: 1204 }, { date: "2026-01-02", n: 0 }, { date: "2026-01-03", n: 0 }]);
  assert.throws(() => fromPage("<html>"), /no contribution calendar/);
});

test("sums up a year", () => {
  const s = summary([["2026-01-30", 1], ["2026-01-31", 2], ["2026-02-01", 0], ["2026-02-02", 9], ["2026-02-03", 1], ["2026-02-04", 1]].map(([date, n]) => ({ date, n })));
  assert.deepEqual([s.total, s.active, s.streak, s.best, s.month, s.top], [14, 5, 3, 3, "2026-02", 11]);
  assert.deepEqual(s.week, [9, 1, 1, 0, 1, 2, 0]); // 2 February 2026 is a Monday
});

test("the first column has seven rows at most and splits private from public", () => {
  const days = Array.from({ length: 60 }, (_, i) => ({ date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), n: 2 }));
  const column = (more) => { const all = [...render({ login: "someone", days, ...more }).matchAll(/>([^<>]+)<\/text>/g)].map((m) => m[1]); return all.slice(all.indexOf("The year") + 1, all.indexOf("Weekdays")).filter((_, i) => i % 2 === 0); };
  assert.deepEqual(column({ private: 110, commits: 8, pulls: 2, stars: 1 }).slice(-4), ["Best week", "Per active day", "In private", "In public"]);
  assert.deepEqual(column({ commits: 100, pulls: 15, reviews: 3, issues: 2, stars: 50 }).slice(-4), ["Stars", "Public commits", "Pull requests", "Reviews"]);
  assert.deepEqual(column({}).slice(-2), ["Best week", "Per active day"]);
  assert.equal(column({ private: 110, stars: 50 }).length, 7);
});

test("colours: names, own colours, and what is not allowed", () => {
  for (const name of Object.keys(palettes)) for (const theme of ["dark", "light"]) assert.ok(ramp(name, theme).every((c) => /^#[\da-f]{6}$/.test(c)));
  assert.deepEqual(ramp(" #FFF , #ee2f0d "), ["#ffffff", "#ee2f0d"]);
  assert.equal(ramp("#2f81f7").at(-1), "#2f81f7");
  assert.equal(toHex(mix(["#112233", "#ee2f0d"].map(toLab), 1)), "#ee2f0d");
  for (const bad of ["pink", "#12", "#fff,red", "toString", "", "#1234567", '#fff"/><script>', Array(9).fill("#fff").join()]) assert.throws(() => ramp(bad), /colour/, bad);
  const svg = render({ login: "x", days: years.wild }, { colors: "#ffffff,#0000ff", background: "#101010", text: "#abc" });
  assert.ok(svg.includes('fill="#101010"') && svg.includes("fill:#aabbcc"));
});

test("languages only show up when there is enough to see, and are escaped", () => {
  const base = { login: "someone", days: years.full }, languages = (n) => [{ name: "C<", n }, { name: "Go", n: 1 }];
  assert.ok(texts(render({ ...base, languages: languages(80) })).includes("C&#60;"));
  assert.ok(texts(render({ ...base, languages: languages(11) })).includes("Biggest days"));
});

test("rejects bad input", async () => {
  await assert.rejects(fetchYear("../admin"), /not a GitHub user name/);
  const y = { login: "x", days: years.one };
  assert.throws(() => render(y, { theme: "pink" }), /unknown theme/);
  assert.throws(() => render(y, { shape: "toString" }), /unknown shape/);
  assert.throws(() => render(y, { background: "url(x)" }), /background/);
  for (const day of [{ date: "</title><script>", n: 1 }, { date: "2026-01-01\n<script>", n: 1 }, { date: "2026-01-01", n: "<script>" }, { date: "2026-01-01", n: -1 }, { date: "2026-01-01", n: NaN }]) assert.throws(() => render({ login: "x", days: [...years.one, day] }), /a day needs/);
  assert.throws(() => render({ login: "x", days: [] }), /a day needs/);
  assert.doesNotMatch(render({ login: "</title><script>", days: years.one }), /<script/);
});
