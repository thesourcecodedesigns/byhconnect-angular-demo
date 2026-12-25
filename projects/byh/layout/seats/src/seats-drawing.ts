import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { layoutText } from '@byh/layout';
import { FloorDrawing } from '@byh/layout/viewer';

import { SEATS_ENGLISH } from './english';

const TIER_COLOURS = 6;

/** Draws the rows of numbered seats of one level, screen, room or stand. */
@Component({
  selector: 'byh-seats-drawing',
  templateUrl: './seats-drawing.svg',
  styleUrl: './seats-drawing.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatsDrawing extends FloorDrawing {
  private readonly text = layoutText('seats', SEATS_ENGLISH);
  /** Each tier keeps one colour, in the order the sections are listed. */
  private readonly tiers = computed(
    () => new Map(this.floor().sections.map((s, i) => [s.id, { ...s, index: i % TIER_COLOURS }])),
  );

  protected readonly units = computed(() =>
    this.placed().map((u) => {
      const tier = this.tiers().get(u.sectionId);
      return {
        ...u,
        tier: tier?.index ?? 0,
        number: u.row ? u.label.slice(u.row.length) : u.label,
        text: this.text.seat(u.label, tier?.label ?? '', this.stateWord(u)),
      };
    }),
  );

  protected readonly selectedRows = computed(
    () => new Set(this.floor().units.flatMap((u) => (this.isSelected(u.unitId) ? [u.row] : []))),
  );
  /** The row letter at both ends of every row. */
  protected readonly rowMarks = computed(() => {
    const rows = new Map<string, { row: string; from: number; to: number; y: number }>();
    for (const u of this.placed()) {
      if (!u.row) continue;
      const r = rows.get(u.row);
      rows.set(u.row, {
        row: u.row,
        y: u.y,
        from: Math.min(r?.from ?? u.x, u.x),
        to: Math.max(r?.to ?? 0, u.x + u.w),
      });
    }
    return [...rows.values()];
  });
}
