import { clearTranslations } from '@angular/localize';

import { countOf, language, loadLanguage, locale, saveLanguage } from './language';

describe('language of the app', () => {
  afterEach(async () => {
    localStorage.clear();
    clearTranslations();
    document.documentElement.lang = 'en';
  });

  it('stays English without a saved language, or with one it does not have', async () => {
    await loadLanguage();
    expect(language()).toBe('');
    localStorage.setItem('byhc.language', 'toString');
    await loadLanguage();
    expect(language()).toBe('');
    expect(locale()).toBe('en-IN');
    expect(countOf(1, 'room')).toBe('1 room');
    expect(countOf(3, 'room')).toBe('3 rooms');
  });

  it('loads the saved language', async () => {
    expect(saveLanguage('ml')).toBe(true);
    await loadLanguage();
    expect(language()).toBe('ml');
    expect(locale()).toBe('ml');
    expect(document.documentElement.lang).toBe('ml');
    expect(countOf(3, 'മുറി')).toBe('3 മുറി');
  });
});
