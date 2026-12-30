import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fetchYear } from "./src/data.js";
import { options } from "./src/options.js";
import { render } from "./src/render.js";

const input = (name) => process.env[`INPUT_${name.toUpperCase()}`]?.trim() || undefined;
try {
  const year = await fetchYear(input("user"), input("token")), out = input("out") ?? "dist";
  const style = { ...Object.fromEntries(Object.keys(options).map((k) => [k, input(k)])), labels: input("labels") !== "false", stats: input("stats") !== "false" };
  mkdirSync(out, { recursive: true });
  for (const theme of ["dark", "light"]) writeFileSync(join(out, `yearform-${theme}.svg`), render(year, { ...style, theme }));
} catch (e) {
  console.log("::error::" + e.message);
  process.exitCode = 1;
}
