/** The languages of the guest app besides English. */
export type Language = 'hi' | 'ml';

export type TextGroup = 'listings' | 'events' | 'help';

/** One English text that guests read and that can be translated. */
export interface SourceText {
  /** For example `property/marina/description`. */
  key: string;
  group: TextGroup;
  /** What it belongs to, such as the name of the listing. */
  owner: string;
  /** Which part of it, such as "Description". */
  part: string;
  text: string;
}

export interface Translation {
  key: string;
  language: Language;
  text: string;
  /** Guests see it only once it is approved. */
  approved: boolean;
  /** The English it was written for. When that changes, guests go back to English. */
  source: string;
  at: string;
  by: string;
}
