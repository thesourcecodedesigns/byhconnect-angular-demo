/** Colour maths for the theme. OKLCH keeps lightness even across hues, so one recipe suits them all. */
export interface Oklch {
  /** Lightness from 0 to 1. */
  l: number;
  /** Strength. 0 is grey. */
  c: number;
  /** Hue in degrees. */
  h: number;
}

type Rgb = [number, number, number];

export const isHex = (text: string): boolean => /^#[0-9a-f]{6}$/i.test(text);

const toLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLinear = (v: number): number =>
  v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

const linearRgb = (hex: string): Rgb =>
  [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255)) as Rgb;

export const toOklch = (hex: string): Oklch => {
  const [r, g, b] = linearRgb(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(a, bb),
    h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360,
  };
};

const oklchToLinear = ({ l, c, h }: Oklch): Rgb => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ];
};

/** Colours a screen cannot show lose strength, not hue or lightness. */
export const toHex = (colour: Oklch): string => {
  let { c } = colour;
  let rgb = oklchToLinear({ ...colour, c });
  while (c > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) {
    c = Math.max(0, c - 0.004);
    rgb = oklchToLinear({ ...colour, c });
  }
  return `#${rgb
    .map((v) => Math.round(255 * fromLinear(Math.min(1, Math.max(0, v)))))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
};

/** The WCAG contrast ratio, from 1 to 21. Normal text needs 4.5. */
export const contrast = (a: string, b: string): number => {
  const [high, low] = [a, b]
    .map(linearRgb)
    .map(([r, g, bl]) => 0.2126 * r + 0.7152 * g + 0.0722 * bl)
    .sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};
