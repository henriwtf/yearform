#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { fetchYear } from "./src/data.js";
import { options } from "./src/options.js";
import { render } from "./src/render.js";

const flags = { ...options, out: "folder for the two files (default: here)", "no-labels": "without months and record day", "no-stats": "only the shape", "no-animation": "don't grow the days one by one" };
const help = `yearform <github user> [options]\n\n${Object.entries(flags).map(([k, v]) => `  --${k.padEnd(14)}${v}`).join("\n")}\n\nSet GITHUB_TOKEN to add languages, pull requests, reviews, issues and stars.`;

try {
  const text = Object.fromEntries([...Object.keys(options), "out"].map((k) => [k, { type: "string" }]));
  const on = Object.fromEntries(["labels", "stats", "animation"].map((k) => [k, { type: "boolean", default: true }]));
  const { values, positionals: [user] } = parseArgs({ allowPositionals: true, allowNegative: true, options: { ...text, ...on, help: { type: "boolean", short: "h" } } });
  if (values.help || !user) { console.log(help); process.exit(values.help ? 0 : 1); }
  const { out = ".", ...style } = values, year = await fetchYear(user, process.env.GITHUB_TOKEN);
  const files = ["dark", "light"].map((theme) => [join(out, `yearform-${theme}.svg`), render(year, { ...style, theme })]);
  mkdirSync(out, { recursive: true });
  for (const [file, svg] of files) { writeFileSync(file, svg); console.log(file); }
} catch (e) {
  console.error("yearform: " + e.message);
  process.exit(1);
}
