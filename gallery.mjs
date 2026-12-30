// node gallery.mjs <user>: draws the pictures in the README and saves the days for the page
import { mkdirSync, writeFileSync } from "node:fs";
import { palettes, themes } from "./src/colors.js";
import { fetchYear } from "./src/data.js";
import { render } from "./src/render.js";
import { shapes } from "./src/shapes.js";

const [user, dir = "examples"] = process.argv.slice(2), year = await fetchYear(user, process.env.GITHUB_TOKEN);
mkdirSync(dir, { recursive: true });

// Several small pictures on one sheet, each with its name below.
function sheet(theme, columns, items) {
  const w = 1200 / columns, art = items.map(({ name, ...style }) => [name, render(year, { theme, labels: false, stats: false, animation: false, ...style })]);
  const size = art.map(([, svg]) => +svg.match(/viewBox="\S+ \S+ \S+ ([\d.]+)"/)[1] * ((w - 40) / 1200)), rows = [];
  for (let i = 0; i < art.length; i += columns) rows.push(Math.max(...size.slice(i, i + columns)) + 58);
  const cells = art.map(([name, svg], i) => {
    const x = (i % columns) * w, row = Math.floor(i / columns), y = rows.slice(0, row).reduce((a, b) => a + b, 0), bottom = y + rows[row] - 58;
    return svg.replace("<svg ", `<svg x="${x + 20}" y="${(bottom - size[i]).toFixed(1)}" width="${w - 40}" height="${size[i].toFixed(1)}" `) + `<text x="${x + w / 2}" y="${(bottom + 24).toFixed(1)}" text-anchor="middle" style="font:19px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;fill:${themes[theme].muted}">${name}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 ${Math.ceil(rows.reduce((a, b) => a + b, 0))}">${cells.join("")}</svg>`;
}

const own = "#f3e3c3,#e08a5b,#6b2fa0";
for (const theme of ["dark", "light"]) {
  writeFileSync(`${dir}/ring-${theme}.svg`, render(year, { theme }));
  writeFileSync(`${dir}/shapes-${theme}.svg`, sheet(theme, 2, Object.keys(shapes).slice(1).map((shape) => ({ name: shape, shape }))));
  writeFileSync(`${dir}/colors-${theme}.svg`, sheet(theme, 3, [...Object.keys(palettes).slice(1).map((colors) => ({ name: colors, colors })), { name: own, colors: own }]));
}
writeFileSync(`${dir}/year.json`, JSON.stringify(year));
