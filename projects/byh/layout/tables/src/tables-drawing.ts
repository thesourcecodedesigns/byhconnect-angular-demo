import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import type { LayoutUnit, UnitStatus } from '@byh/layout';
import { FloorDrawing } from '@byh/layout/viewer';

import { SEAT_GAP, SEAT_SIZE, seatMarks } from './chairs';

/** Draws the tables of a restaurant, or the spaces of a hall. */
@Component({
  selector: 'byh-tables-drawing',
  templateUrl: './tables-drawing.svg',
  styleUrl: './tables-drawing.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablesDrawing extends FloorDrawing {
  protected readonly gap = SEAT_GAP;
  protected readonly seatSize = SEAT_SIZE;

  protected readonly units = computed(() =>
    this.placed().map((u) => ({
      ...u,
      seatsAt: u.shape === 'space' ? [] : seatMarks(u),
      fontSize: Math.min(1.15, (u.w * 1.45) / Math.max(1, u.label.length)),
      text: this.describe(u, u.status),
    })),
  );

  private describe(u: LayoutUnit, status: UnitStatus): string {
    const state = this.statusWord(status);
    return u.shape === 'space'
      ? `${u.label || 'Space without a name'}, up to ${u.seats} guests, ${state}`
      : `Table ${u.label || 'without a number'}, ${u.seats} ${u.seats === 1 ? 'seat' : 'seats'}, ${state}`;
  }
}
