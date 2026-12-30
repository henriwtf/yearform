// The options that the command and the action share.
import { palettes } from "./colors.js";
import { shapes } from "./shapes.js";

export const options = {
  shape: `${Object.keys(shapes).join(", ")} (default: ring)`,
  colors: `${Object.keys(palettes).join(", ")} or your own from quiet to busy, for example "#e9e2d5,#ee2f0d"`,
  text: "colour of the text (default: fits GitHub)",
  background: "colour of the background (default: transparent)",
};
