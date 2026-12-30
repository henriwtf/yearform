// node gallery.mjs <user>: draws the pictures in the README and saves the days for the page
import { mkdirSync, writeFileSync } from "node:fs";
import { palettes } from "./src/colors.js";
import { fetchYear } from "./src/data.js";
import { render } from "./src/render.js";
import { shapes } from "./src/shapes.js";

const [user, dir = "examples"] = process.argv.slice(2), year = await fetchYear(user, process.env.GITHUB_TOKEN);
const own = { own: "#f3e3c3,#e08a5b,#6b2fa0" }, colors = { ...Object.fromEntries(Object.keys(palettes).slice(1).map((p) => [p, p])), ...own };
mkdirSync(dir, { recursive: true });
for (const theme of ["dark", "light"]) {
  for (const shape of Object.keys(shapes)) writeFileSync(`${dir}/${shape}-${theme}.svg`, render(year, { shape, theme }));
  for (const [name, c] of Object.entries(colors)) writeFileSync(`${dir}/color-${name}-${theme}.svg`, render(year, { colors: c, theme, labels: false, stats: false }));
}
writeFileSync(`${dir}/year.json`, JSON.stringify(year));
