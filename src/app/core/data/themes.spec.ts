import { contrast, toHex, toOklch } from './colour';
import { DEFAULT_THEME, THEME_PRESETS, isDarkened, themePalette } from './themes';

// Fixed in every theme. The values are in _tokens.scss.
const TEXT = {
  light: { primary: '#111827', secondary: '#4b5563' },
  dark: { primary: '#eef1e6', secondary: '#b9c0ae' },
};

const AWKWARD = ['#ffffff', '#000000', '#ffff00', '#00ff00', '#0000ff', '#ff00ff', '#808080'];

describe('themes', () => {
  it('keeps a colour the same through the conversion', () => {
    for (const hex of ['#162311', '#ba0001', '#e8ecd1', '#0065ad', '#ffffff', '#000000'])
      expect(toHex(toOklch(hex))).toBe(hex);
  });

  it('keeps text readable whatever colours are picked', () => {
    const themes = [
      ...THEME_PRESETS,
      ...AWKWARD.flatMap((main) => AWKWARD.map((accent) => ({ main, accent }))),
    ];
    for (const theme of themes)
      for (const mode of ['light', 'dark'] as const) {
        const p = themePalette(theme)[mode];
        const pairs: [string, string][] = [
          [p['--byh-text-inverse'], p['--byh-bg-dark']],
          [p['--byh-text-inverse'], p['--byh-bg-dark-raised']],
          [p['--byh-text-inverse'], p['--byh-bg-brand']],
          [p['--byh-text-inverse'], p['--byh-bg-brand-hover']],
          [p['--byh-bg-dark'], p['--byh-bg-app-warm']],
          [p['--byh-bg-dark'], p['--byh-bg-surface']],
          [p['--byh-text-accent'], p['--byh-bg-surface']],
          [p['--byh-text-side'], p['--byh-bg-side']],
          [p['--byh-text-side'], p['--byh-bg-side-raised']],
          [TEXT[mode].primary, p['--byh-bg-app-warm']],
          [TEXT[mode].secondary, p['--byh-bg-app']],
          [TEXT[mode].secondary, p['--byh-bg-olive-subtle']],
        ];
        pairs.forEach(([a, b], i) =>
          expect(
            contrast(a, b),
            `${theme.main} ${theme.accent} ${mode} pair ${i}`,
          ).toBeGreaterThanOrEqual(4.5),
        );
      }
  });

  it('says when a colour has to be darkened', () => {
    expect(isDarkened(DEFAULT_THEME)).toEqual({ main: false, accent: false });
    expect(isDarkened({ main: '#ffd400', accent: '#ba0001' })).toEqual({
      main: true,
      accent: false,
    });
  });
});
