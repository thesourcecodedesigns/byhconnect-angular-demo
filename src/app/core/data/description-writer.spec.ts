import { DESCRIPTION_LIMIT, DESCRIPTION_STYLES, writeDescription } from './description-writer';
import { buildSeed, emptyProperty } from './seed.data';

const seed = buildSeed('2026-12-25');
const property = (id: string) => seed.properties.find((p) => p.id === id)!;

describe('description drafts', () => {
  it('fits the limit and changes with the variant for every sample property', () => {
    for (const p of [...seed.properties, emptyProperty('new')]) {
      for (const { id } of DESCRIPTION_STYLES) {
        const text = writeDescription(p, id, 0);
        expect(text.length, `${p.name} ${id}`).toBeGreaterThan(0);
        expect(text.length, `${p.name} ${id}`).toBeLessThanOrEqual(DESCRIPTION_LIMIT);
        expect(text).not.toMatch(/undefined|null| {2}/);
      }
    }
    expect(writeDescription(property('marina'), 'friendly', 1)).not.toBe(
      writeDescription(property('marina'), 'friendly', 0),
    );
  });

  it('uses only what the listing says', () => {
    const amber = property('amber');
    expect(writeDescription(amber, 'polished', 0)).toContain(
      'an Italian restaurant in Marine Drive',
    );
    const bare = {
      ...amber,
      amenities: [],
      menu: [],
      policies: { ...amber.policies, dressCode: '' },
    };
    expect(writeDescription(bare, 'polished', 0)).toBe(
      'The Amber Table is an Italian restaurant in Marine Drive, Kochi. It was built in 2016.',
    );
  });

  it('drops whole sentences when the text is too long', () => {
    const marina = property('marina');
    const long = {
      ...marina,
      roomTypes: marina.roomTypes.map((r) => ({ ...r, name: 'Very long room name '.repeat(9) })),
    };
    const text = writeDescription(long, 'polished', 1);
    expect(text.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT);
    expect(text.endsWith('.')).toBe(true);
  });
});
