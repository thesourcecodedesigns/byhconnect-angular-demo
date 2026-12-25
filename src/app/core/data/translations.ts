import type {
  HelpCentre,
  Language,
  Property,
  SourceText,
  Translation,
  VenueEvent,
} from '../models';

export const LANGUAGES: { id: Language; name: string; own: string }[] = [
  { id: 'hi', name: 'Hindi', own: 'हिन्दी' },
  { id: 'ml', name: $localize`Malayalam`, own: 'മലയാളം' },
];

export type TextState = 'missing' | 'waiting' | 'old' | 'approved';

/** Every English text guests read that can be translated. Names stay as they are. */
export const sourceTexts = (
  properties: Property[],
  events: VenueEvent[],
  help: Pick<HelpCentre, 'articles'>,
): SourceText[] => {
  const live = properties.filter((p) => p.status === 'live');
  const open = new Set(live.map((p) => p.id));
  return [
    ...live.flatMap((p): SourceText[] => {
      const base = { group: 'listings' as const, owner: p.name };
      return [
        { ...base, part: $localize`Description`, key: 'description', text: p.basic.description },
        { ...base, part: $localize`Directions`, key: 'directions', text: p.location.directions },
        { ...base, part: $localize`Rules`, key: 'rules', text: p.policies.houseRules },
      ].map((t) => ({ ...t, key: `property/${p.id}/${t.key}` }));
    }),
    ...events
      .filter((e) => open.has(e.propertyId))
      .map((e): SourceText => ({
        key: `event/${e.id}/description`,
        group: 'events',
        owner: e.title,
        part: $localize`Description`,
        text: e.description,
      })),
    ...help.articles
      .filter((a) => a.on)
      .flatMap((a): SourceText[] => {
        const base = { group: 'help' as const, owner: a.question };
        return [
          { ...base, part: $localize`Question`, key: `help/${a.id}/question`, text: a.question },
          { ...base, part: $localize`Answer`, key: `help/${a.id}/answer`, text: a.answer },
        ];
      }),
  ].filter((t) => t.text.trim());
};

export const textState = (source: SourceText, t: Translation | undefined): TextState =>
  !t ? 'missing' : t.source !== source.text ? 'old' : t.approved ? 'approved' : 'waiting';

/** What a guest reads: the approved translation, or the English until there is one. */
export const translated = (
  list: Translation[],
  key: string,
  language: Language | 'en',
  english: string,
): string =>
  list.find((t) => t.key === key && t.language === language && t.approved && t.source === english)
    ?.text ?? english;
