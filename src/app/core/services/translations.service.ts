import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { type TextState, sourceTexts, textState, translated } from '../data/translations';
import type { Language, SourceText, Translation } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

export interface TextRow {
  source: SourceText;
  translation: Translation | undefined;
  state: TextState;
}

/** The Hindi and Malayalam versions of what vendors and Book Your Hour write in English. */
@Injectable({ providedIn: 'root' })
export class TranslationsService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly list = this.store.select('translations');
  private readonly sources = computed(() =>
    sourceTexts(
      this.store.select('properties')(),
      this.store.select('events')(),
      this.store.select('help')(),
    ),
  );

  /** Every text with what there is in one language. */
  rows(language: Language): TextRow[] {
    const mine = new Map(
      this.list()
        .filter((t) => t.language === language)
        .map((t) => [t.key, t]),
    );
    return this.sources().map((source) => {
      const translation = mine.get(source.key);
      return { source, translation, state: textState(source, translation) };
    });
  }

  /** Written, and waiting for somebody to approve it. */
  readonly waiting = computed(() =>
    (['hi', 'ml'] as Language[]).flatMap((l) => this.rows(l)).filter((r) => r.state === 'waiting'),
  );

  /** Saves the wording for the English as it is now. An empty text takes the translation away. */
  save(source: SourceText, language: Language, text: string, approved: boolean): void {
    const words = text.trim();
    this.store.update('translations', (list) => {
      const others = list.filter((t) => !(t.key === source.key && t.language === language));
      return words
        ? [
            ...others,
            {
              key: source.key,
              language,
              text: words,
              approved,
              source: source.text,
              at: new Date().toISOString(),
              by: this.session.account()?.name ?? $localize`Unknown`,
            },
          ]
        : others;
    });
    const verb = !words ? $localize`Removed` : approved ? $localize`Approved` : $localize`Saved`;
    const name = language === 'hi' ? $localize`Hindi` : $localize`Malayalam`;
    this.activity.log(
      'translations',
      $localize`${verb}:verb: the ${name}:name: text of ${source.owner}:owner:: ${source.part.toLowerCase()}:part:`,
    );
  }

  /** What a guest reads in this language. */
  read(key: string, language: Language | 'en', english: string): string {
    return translated(this.list(), key, language, english);
  }
}
