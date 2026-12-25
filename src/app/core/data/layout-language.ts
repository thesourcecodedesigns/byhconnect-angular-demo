import type { Language } from '../models';

const KEY = 'byhc.language';

const FILES: Record<Language, () => Promise<{ default: LayoutTranslations }>> = {
  hi: () => import('@byh/layout/locales/hi.json'),
  ml: () => import('@byh/layout/locales/ml.json'),
};

interface LayoutTranslations {
  translations: Record<string, string>;
}

/** The language of the layout tools in this browser. Empty is English. The rest of the app is in English only. */
export const savedLanguage = (): Language | '' => {
  try {
    const saved = localStorage.getItem(KEY) ?? '';
    return Object.hasOwn(FILES, saved) ? (saved as Language) : '';
  } catch {
    return '';
  }
};

/** False when the browser refuses to save. The texts change once the page is loaded again. */
export const saveLanguage = (language: Language | ''): boolean => {
  try {
    localStorage.setItem(KEY, language);
    return true;
  } catch {
    return false;
  }
};

/** Runs before the app starts, because every text is translated the first time it is read. */
export const loadLanguage = async (): Promise<void> => {
  const language = savedLanguage();
  if (!language) return;
  try {
    const [{ loadTranslations }, file] = await Promise.all([
      import('@angular/localize'),
      FILES[language](),
    ]);
    loadTranslations(file.default.translations);
  } catch (error) {
    // English is better than no app.
    console.error(error);
  }
};
