import type { ThemeColours } from '../models';
import { type Oklch, contrast, toHex, toOklch } from './colour';

export interface ThemePreset extends ThemeColours {
  name: string;
}

/** The first one is the Book Your Hour brand, as written in `_tokens.scss`. */
export const THEME_PRESETS: ThemePreset[] = [
  { name: 'Book Your Hour', main: '#162311', accent: '#ba0001' },
  { name: $localize`Navy and orange`, main: '#14284b', accent: '#c2410c' },
  { name: $localize`Teal and amber`, main: '#0f3d3e', accent: '#a34a07' },
  { name: $localize`Plum and pink`, main: '#3b1535', accent: '#b0125b' },
  { name: $localize`Slate and teal`, main: '#1f2937', accent: '#0f766e' },
];

export const DEFAULT_THEME: ThemeColours = {
  main: THEME_PRESETS[0].main,
  accent: THEME_PRESETS[0].accent,
};

export const sameTheme = (a: ThemeColours, b: ThemeColours): boolean =>
  a.main === b.main && a.accent === b.accent;

export const themeName = (theme: ThemeColours): string =>
  THEME_PRESETS.find((p) => sameTheme(p, theme))?.name ?? $localize`Your own colours`;

type Palette = Record<`--byh-${string}`, string>;

export interface ThemePalette {
  light: Palette;
  dark: Palette;
}

/** Neutral in every theme when the app is light. The same values as in `_tokens.scss`. */
const STATIC_LIGHT: Palette = {
  '--byh-bg-surface': '#ffffff',
  '--byh-bg-surface-subtle': '#f9fafb',
  '--byh-bg-surface-muted': '#f3f4f6',
  '--byh-border-subtle': '#e5e7eb',
  '--byh-border-control': '#8b9389',
};

/** A little over the 4.5 that normal text needs. */
const READABLE = 4.6;

/** Darkens a colour until it reads well next to every colour given. */
const darkenFor = (colour: Oklch, others: string[]): string => {
  let { l } = colour;
  while (l > 0 && others.some((o) => contrast(toHex({ ...colour, l }), o) < READABLE)) l -= 0.01;
  return toHex({ ...colour, l: Math.max(0, l) });
};

/**
 * Works out every themed token from two colours. Status colours (good, waiting, problem) are
 * not here: red must keep meaning "problem" whatever the accent is.
 */
export const themePalette = ({ main, accent }: ThemeColours): ThemePalette => {
  const m = toOklch(main);
  const a = toOklch(accent);
  // A grey main colour gives grey backgrounds, not a random tint.
  const tint = Math.min(1, m.c / 0.035);
  const shade = (l: number, c: number): string => toHex({ l, c: c * tint, h: m.h });

  const warm = shade(0.93, 0.03);
  const solid = darkenFor(m, ['#ffffff', warm]);
  const brand = darkenFor(a, ['#ffffff']);
  const side = toHex({ ...m, l: Math.min(m.l, 0.34) });
  const sideL = toOklch(side).l;
  const fixed: Palette = {
    '--byh-bg-side': side,
    '--byh-bg-side-raised': toHex({ ...m, l: sideL + 0.09 }),
    '--byh-text-side': warm,
  };
  const lift = (hex: string, by: number): string => {
    const x = toOklch(hex);
    return toHex({ ...x, l: x.l + by });
  };

  const brandDark = toHex({ l: 0.78, c: Math.min(a.c, 0.13), h: a.h });
  const inverseDark = shade(0.22, 0.03);
  return {
    light: {
      ...STATIC_LIGHT,
      ...fixed,
      '--byh-bg-app': shade(0.99, 0.008),
      '--byh-bg-app-warm': warm,
      '--byh-bg-cream-subtle': shade(0.98, 0.009),
      '--byh-bg-olive-subtle': shade(0.95, 0.02),
      '--byh-bg-dark': solid,
      '--byh-bg-dark-raised': toOklch(solid).l < 0.4 ? lift(solid, 0.09) : lift(solid, -0.06),
      '--byh-bg-brand': brand,
      '--byh-bg-brand-hover': lift(brand, -0.06),
      '--byh-text-accent': brand,
      '--byh-text-inverse': '#ffffff',
      '--byh-text-inverse-cream': warm,
      '--byh-border-cream': shade(0.88, 0.035),
    },
    dark: {
      ...fixed,
      '--byh-bg-app': shade(0.19, 0.014),
      '--byh-bg-app-warm': shade(0.35, 0.034),
      '--byh-bg-surface': shade(0.235, 0.018),
      '--byh-bg-surface-subtle': shade(0.255, 0.02),
      '--byh-bg-surface-muted': shade(0.295, 0.022),
      '--byh-bg-cream-subtle': shade(0.265, 0.021),
      '--byh-bg-olive-subtle': shade(0.295, 0.025),
      '--byh-bg-dark': shade(0.87, 0.05),
      '--byh-bg-dark-raised': shade(0.93, 0.03),
      '--byh-bg-brand': brandDark,
      '--byh-bg-brand-hover': lift(brandDark, 0.06),
      '--byh-text-accent': brandDark,
      '--byh-text-inverse': inverseDark,
      '--byh-text-inverse-cream': inverseDark,
      '--byh-border-subtle': shade(0.315, 0.025),
      '--byh-border-cream': shade(0.38, 0.034),
      '--byh-border-control': shade(0.58, 0.028),
    },
  };
};

/**
 * CSS custom properties for a theme. Each holds both modes, so switching between light and dark
 * only changes `color-scheme`.
 */
export const themeVars = (theme: ThemeColours): Record<string, string> => {
  const { light, dark } = themePalette(theme);
  return Object.fromEntries(
    Object.keys(dark).map((key) => {
      const name = key as keyof Palette;
      return [name, `light-dark(${light[name]}, ${dark[name]})`];
    }),
  );
};

/** True when the colours are shown darker than picked, so that text on them can be read. */
export const isDarkened = (theme: ThemeColours): { main: boolean; accent: boolean } => {
  const { light } = themePalette(theme);
  const lower = (shown: string, picked: string): boolean =>
    toOklch(shown).l < toOklch(picked).l - 0.005;
  return {
    main: lower(light['--byh-bg-dark'], theme.main),
    accent: lower(light['--byh-bg-brand'], theme.accent),
  };
};
