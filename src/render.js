// Sets the text around the sculpture and writes the SVG.
import { hexColor, mix, ramp, themes, toHex, toLab } from "./colors.js";
import { summary } from "./data.js";
import { CELL, f1, sculpt, W } from "./scene.js";
import { shapes } from "./shapes.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString("en-US");
const day = (date) => `${+date.slice(8)} ${MONTHS[+date.slice(5, 7) - 1]}`;

// Keeps track of the free space around the sculpture.
function layout(art, limit) {
  const labels = [], inside = (b, [x, y], m = 4) => Math.abs(x - b.x) < b.w / 2 + m && Math.abs(y - b.y) < b.h / 2 + m;
  const free = (b, m = 4) => {
    if (b.x - b.w / 2 < 2 || b.x + b.w / 2 > W - 2 || b.y - b.h / 2 < 2 || b.y + b.h / 2 > limit) return false;
    if (labels.some((o) => Math.abs(o.x - b.x) < (o.w + b.w) / 2 + 8 && Math.abs(o.y - b.y) < (o.h + b.h) / 2 + 4) || labels.some((o) => o.line?.some((q) => inside(b, q)))) return false;
    for (let x = b.x - b.w / 2 - m; x <= b.x + b.w / 2 + m; x += CELL / 2) for (let y = b.y - b.h / 2 - m; y <= b.y + b.h / 2 + m; y += CELL / 2) if (art.taken([x, y])) return false;
    return true;
  };
  const trace = (a, b) => Array.from({ length: 33 }, (_, k) => [0, 1].map((c) => a[c] + (b[c] - a[c]) * (k / 32)));
  // The closest free spot around a point, with a line back to it that runs across as little as possible.
  const near = ([cx, cy], w, h, { from = 0, far = 240, line = false } = {}) => {
    let best;
    for (let r = from; r <= far && !(best && r > best.cost); r += 6) for (let k = 0; k < (r ? 36 : 1); k++) {
      const a = (k / 36) * 2 * Math.PI - Math.PI / 2, b = { x: cx + Math.cos(a) * (r + (line ? w / 2 : 0)), y: cy + Math.sin(a) * (r + (line ? h / 2 : 0)), w, h };
      if (!free(b)) continue;
      let cost = r;
      if (line) {
        b.line = trace([cx, cy], [b.x, b.y]);
        if (b.line.some((q) => labels.some((o) => inside(o, q)))) continue;
        cost += 9 * b.line.filter((q) => art.taken(q) && Math.hypot(q[0] - cx, q[1] - cy) > 8).length;
      }
      if (!best || cost < best.cost) best = { ...b, cost };
    }
    if (best) labels.push(best);
    return best;
  };
  return { near, free, add: (b) => (labels.push(b), b) };
}

export function render(year, { theme = "dark", shape = "ring", colors, text, background, labels = true, stats = true, animation = true } = {}) {
  if (!Object.hasOwn(themes, theme)) throw new Error(`unknown theme "${theme}"`);
  if (!Object.hasOwn(shapes, shape)) throw new Error(`unknown shape "${shape}", there is ${Object.keys(shapes).join(", ")}`);
  // The days may come from anywhere and end up in the SVG, so nothing but dates and numbers gets through.
  if (!year.days?.length || !year.days.every((d) => /^\d{4}-\d\d-\d\d$/.test(d.date) && Number.isSafeInteger(d.n) && d.n >= 0)) throw new Error("a day needs a date like 2026-12-31 and a number");
  const back = background && hexColor(background, "background");
  if (back) theme = toLab(back)[0] > 0.6 ? "light" : "dark"; // so that the text can be read on it
  const tone = { ...themes[theme], ...(text && { text: hexColor(text, "text"), muted: hexColor(text, "text") + "a6" }) }, stops = ramp(colors, theme).map(toLab);
  const { days, login } = year, s = summary(days), art = sculpt(days, shapes[shape], stops, tone), out = [], notes = [];
  const floor = art.bottom + (labels ? 40 : 14), room = layout(art, floor), accent = toHex(mix(stops, 1)), soft = toHex(mix(stops, 0.45));
  const put = (list, x, y, cls, value, anchor) => list.push(`<text${cls ? ` class="${cls}"` : ""} x="${f1(x)}" y="${f1(y)}"${anchor ? ` text-anchor="${anchor}"` : ""}>${escape(value)}</text>`);

  // The total goes into the middle if the shape has one.
  let inside = false;
  if (stats) {
    const { hole } = shapes[shape], size = Math.max(num(s.total).length * 40, 116), spot = hole && room.near(art.ground(hole), size, 86, { far: 70 });
    if ((inside = Boolean(spot))) { put(out, spot.x, spot.y + 14, "n", num(s.total), "middle"); put(out, spot.x, spot.y + 40, "m", s.total === 1 ? "contribution" : "contributions", "middle"); }
  }
  if (labels && s.total) {
    const p = art.pieces[s.best], value = `${num(days[s.best].n)} on ${day(days[s.best].date)}`, b = room.near(p.head, value.length * 10.2, 22, { from: 16, line: true });
    if (b) {
      const end = b.line.findLast((q) => Math.abs(q[0] - b.x) > b.w / 2 + 4 || Math.abs(q[1] - b.y) > b.h / 2 + 1);
      notes.push(`<g style="--i:${s.best}"><path class="l" d="M${p.head.map(f1).join(" ")}L${end.map(f1).join(" ")}"/>`); put(notes, b.x, b.y + 7, "b", value, "middle"); notes.push("</g>");
    }
  }
  if (labels) {
    // A month stands as close to its days as possible, below them if it can, and never closer to another month.
    const month = days.map((d) => +d.date.slice(5, 7) - 1), base = art.pieces.map((p) => art.ground(p.at, p.floor));
    for (const key of new Set(days.map((d) => d.date.slice(0, 7)))) {
      const own = days.flatMap((d, i) => (d.date.startsWith(key) ? [i] : []));
      if (own.length < 10) continue;
      const middle = own.slice((own.length >> 1) - 3, (own.length >> 1) + 4), i = shapes[shape].grid ? middle.reduce((a, b) => (base[b][1] > base[a][1] ? b : a)) : middle[3], [cx, cy] = base[i];
      let best;
      for (let r = 14; r < 200 && !(best && r > best.cost); r += 4) for (let k = 0; k < 36; k++) {
        const a = (k / 36) * 2 * Math.PI, b = { x: cx + Math.cos(a) * (r + 10), y: cy + Math.sin(a) * r, w: 34, h: 16 };
        const cost = r + 16 * (1 - Math.sin(a)) + (Math.cos(a) * (W / 2 - cx) > 0 ? 6 : 0);
        if (best?.cost <= cost || !room.free(b)) continue;
        const next = base.reduce((m, [x, y], j) => { const d = (x - b.x) ** 2 + (y - b.y) ** 2; return d < m[0] ? [d, j] : m; }, [Infinity]);
        const all = cost + (month[next[1]] === month[i] ? 0 : 70);
        if (!best || all < best.cost) best = { ...b, cost: all };
      }
      if (best) { room.add(best); notes.push(`<g style="--i:${i}">`); put(notes, best.x, best.y + 6, "m", MONTHS[month[i]], "middle"); notes.push("</g>"); }
    }
  }

  let y = floor;
  if (stats) {
    // Seven rows, like the weekdays. What GitHub knows about the account comes first, the rest is filled up from the days.
    const columns = [], count = (n, one, many) => n ? [[n === 1 ? one : many, num(n)]] : [], hidden = Math.min(year.private ?? 0, s.total);
    const facts = [
      ...(inside ? [] : [["Contributions", num(s.total)]]),
      ["Active days", `${num(s.active)} of ${days.length}`], ["Longest streak", `${num(s.streak)} ${s.streak === 1 ? "day" : "days"}`],
      ...(s.total ? [["Busiest month", LONG[+s.month.slice(5) - 1]]] : []),
    ], known = [
      ...count(year.stars >= 10 && year.stars, "", "Stars"),
      ...(hidden ? [["In private", num(hidden)], ...count(s.total - hidden, "In public", "In public")]
        : [...count(year.commits, "Public commit", "Public commits"), ...count(year.pulls, "Pull request", "Pull requests"), ...count(year.reviews, "Review", "Reviews"), ...count(year.issues, "Issue", "Issues")]),
    ].slice(0, 7 - facts.length), filled = s.total ? [["Best week", num(s.top)], ["Per active day", num(Math.round(s.total / s.active))]] : [];
    columns.push(["The year", [...facts, ...filled.slice(0, 7 - facts.length - known.length), ...known]]);
    columns.push(["Weekdays", s.week.map((n, i) => [WEEK[i], num(n), n / Math.max(1, ...s.week)])]);
    const langs = year.languages ?? [], sum = langs.reduce((a, l) => a + l.n, 0);
    if (sum >= 50 && langs.length > 1) columns.push(["Languages", langs.slice(0, 7).map((l) => [l.name, `${Math.max(1, Math.round((100 * l.n) / sum))}%`, l.n / langs[0].n])]);
    else if (s.total) columns.push(["Biggest days", days.filter((d) => d.n).toSorted((a, b) => b.n - a.n).slice(0, 7).map((d) => [day(d.date), num(d.n), d.n / days[s.best].n])]);
    const wide = 330, gap = (W - 16 - 3 * wide) / 2;
    columns.forEach(([title, rows], c) => {
      const x = 8 + c * (wide + gap), names = Math.max(...rows.map((r) => r[0].length)) * 9.4 + 12, values = Math.max(...rows.map((r) => r[1].length)) * 9.6 + 18;
      put(out, x, y + 26, "h", title);
      rows.forEach(([name, value, share], i) => {
        const line = y + 56 + i * 25, room = wide - names - values;
        put(out, x, line, "m", name); put(out, x + wide, line, "", value, "end");
        if (share !== undefined) out.push(`<path fill="${share === 1 ? accent : soft}" d="M${f1(x + names)} ${line - 10}h${f1(Math.max(2, room * share))}v8h-${f1(Math.max(2, room * share))}z"/>`);
      });
    });
    y += 56 + 25 * Math.max(...columns.map((c) => c[1].length));
  }
  const height = Math.ceil(y), pad = back ? 32 : 0, name = `${num(s.total)} contributions by ${login} on ${num(s.active)} days, the longest streak was ${num(s.streak)} days.`;
  const css = `text{font:17px -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;font-variant-numeric:tabular-nums;fill:${tone.text}}.m{fill:${tone.muted}}.b,.h{font-weight:600}.b{font-size:18px}.n{font-size:68px;font-weight:600;letter-spacing:-2px;font-variant-numeric:normal}.l{stroke:${tone.muted};fill:none}`
    + (animation ? `.p g{transform-box:fill-box;transform-origin:50% 100%;animation:p .7s cubic-bezier(.2,.9,.3,1) calc(var(--i)*9ms) both}.t g,.s{animation:t .6s calc(var(--i)*9ms + .3s) both}.s{--i:180;animation-duration:2s}@keyframes p{0%{transform:scaleY(0)}}@keyframes t{0%{opacity:0}}@media(prefers-reduced-motion:reduce){.p g,.t g,.s{animation:none}}` : "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad / 2} ${W + 2 * pad} ${height + 1.5 * pad}" role="img"><title>${escape(name)}</title><style>${css}</style>`
    + `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-opacity="0"/><stop offset="1" stop-opacity=".28"/></linearGradient><filter id="b" x="-5%" y="-10%" width="110%" height="120%"><feGaussianBlur stdDeviation="4"/></filter></defs>`
    + (back ? `<path fill="${back}" d="M${-pad} ${-pad / 2}h${W + 2 * pad}v${height + 1.5 * pad}H${-pad}z"/>` : "")
    + `<g class="s"><path filter="url(#b)" opacity="${tone.shadow}" d="${art.shadow}"/></g><g class="p">${art.order.map((i) => art.pieces[i].svg).join("")}</g><g class="t">${notes.join("")}</g>${out.join("")}</svg>`;
}
