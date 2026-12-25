import type { Language } from './models';

const KEY = 'byhc.language';

interface Texts {
  translations: Record<string, string>;
}

/** The app's texts, the layout library's, and the names of days and months. */
const FILES = {
  hi: () =>
    Promise.all([
      import('../../locales/hi.json'),
      import('@byh/layout/locales/hi.json'),
      import('@angular/common/locales/hi'),
    ]),
  ml: () =>
    Promise.all([
      import('../../locales/ml.json'),
      import('@byh/layout/locales/ml.json'),
      import('@angular/common/locales/ml'),
    ]),
} satisfies Record<Language, () => Promise<[{ default: Texts }, { default: Texts }, unknown]>>;

let current: Language | '' = '';

/** The language the app started in. Empty is English. */
export const language = (): Language | '' => current;

/** For dates, and for amounts in short words such as "लाख". */
export const locale = (): string => current || 'en-IN';

/** For example "3 rooms". Hindi and Malayalam use one word after every number. */
export const countOf = (n: number, word: string): string =>
  `${n} ${word}${n === 1 || current ? '' : 's'}`;

const saved = (): Language | '' => {
  try {
    const value = localStorage.getItem(KEY) ?? '';
    return Object.hasOwn(FILES, value) ? (value as Language) : '';
  } catch {
    return '';
  }
};

/** False when the browser refuses to save. The app changes once the page is loaded again. */
export const saveLanguage = (value: Language | ''): boolean => {
  try {
    localStorage.setItem(KEY, value);
    return true;
  } catch {
    return false;
  }
};

/** Runs before any other part of the app loads, because every text is translated the first time it is read. */
export const loadLanguage = async (): Promise<void> => {
  const wanted = saved();
  if (!wanted) return;
  try {
    const [{ loadTranslations }, { registerLocaleData }, [app, layout, names]] = await Promise.all([
      import('@angular/localize'),
      import('@angular/common'),
      FILES[wanted](),
    ]);
    loadTranslations({ ...app.default.translations, ...layout.default.translations });
    registerLocaleData(names.default, wanted);
    document.documentElement.lang = wanted;
    current = wanted;
  } catch (error) {
    // English is better than no app.
    console.error(error);
  }
};
