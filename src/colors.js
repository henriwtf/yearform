// Colours run from a quiet day to a very busy one. They are mixed in OKLab, so nothing turns grey or pink on the way.
export const palettes = {
  ember: ["#e9e2d5", "#f2bd84", "#fb7434", "#ee2f0d"],
  github: { dark: ["#0f5a34", "#0a7a3b", "#26a641", "#4be365"], light: ["#a6ecb2", "#40c463", "#2c9a4a", "#1b6433"] },
  ocean: ["#dce8ea", "#86c8dd", "#2f8fd8", "#1f4fd0"],
  sakura: ["#efe4e4", "#f5b5c3", "#ee6b92", "#cf2561"],
  gold: ["#e8e3d8", "#ecd28a", "#e6a91f", "#b86e00"],
  mono: { dark: ["#3b424b", "#757d87", "#b6bdc5", "#ffffff"], light: ["#d5d9de", "#9aa1a9", "#5b626a", "#15181c"] },
};

export const themes = {
  dark: { text: "#f0f6fc", muted: "#9198a1", line: "#3d444d", empty: "#2b323b", shadow: 0.55 },
  light: { text: "#1f2328", muted: "#59636e", line: "#d1d9e0", empty: "#dfe3e8", shadow: 0.2 },
};

const HEX = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;
export function hexColor(value, name) {
  if (!HEX.test(value ?? "")) throw new Error(`${name} has to be a colour like #ff3412, not "${value}"`);
  return (value.length === 4 ? "#" + [...value.slice(1)].map((c) => c + c).join("") : value).toLowerCase();
}

// Accepts the name of a palette, one colour, or two to eight colours from quiet to busy.
export function ramp(colors = "ember", theme = "dark") {
  if (Object.hasOwn(palettes, colors)) { const p = palettes[colors]; return p[theme] ?? p; }
  const list = (Array.isArray(colors) ? colors : String(colors).split(",")).map((c) => c.trim()).filter(Boolean);
  if (!list.length || list.length > 8 || !list.every((c) => c.startsWith("#"))) throw new Error(`unknown colours "${colors}". Use ${Object.keys(palettes).join(", ")} or up to eight colours like #e9e2d5,#ee2f0d`);
  const out = list.map((c) => hexColor(c, "colors"));
  return out.length > 1 ? out : [theme === "dark" ? "#d9dce0" : "#d5d9de", out[0]];
}

const { cbrt } = Math, linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export function toLab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function toHex([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return "#" + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => Math.round(255 * Math.min(1, Math.max(0, gamma(Math.max(0, v))))).toString(16).padStart(2, "0")).join("");
}
export function mix(stops, t) {
  const s = Math.min(0.999999, Math.max(0, t)) * (stops.length - 1), i = Math.floor(s);
  return stops[i].map((v, k) => v + (stops[i + 1][k] - v) * (s - i));
}
