export const HEX: Record<string, string> = {
  white: "#F5F5F2", "off white": "#EDE8DC", black: "#1A1A1A", charcoal: "#3A3A3C", "light grey": "#CFCFCB", "heather grey": "#B8B8B5",
  navy: "#1F2A44", indigo: "#2E3A6B", "sky blue": "#9DBFD9", "blue stripe": "#8FA9C9", sand: "#CDB99A", khaki: "#B5A27A",
  olive: "#6F7149", forest: "#234235", "bottle green": "#1F4A36", maroon: "#6A1E2C",
};
export const colourHex = (name: string) => HEX[name.toLowerCase()] ?? "#CFC8B8";
export function isDark(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

/** Design tokens the text sits in: keep in step with tailwind.config.ts. */
export const PAPER = "#FFFFFF", INK = "#1D1B19";
const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string) { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); }
/** Whichever of paper or ink reads better on this background, judged by real contrast and not by a brightness guess. */
export const readableOn = (bg: string): "paper" | "ink" => (contrastRatio(bg, PAPER) >= contrastRatio(bg, INK) ? "paper" : "ink");
