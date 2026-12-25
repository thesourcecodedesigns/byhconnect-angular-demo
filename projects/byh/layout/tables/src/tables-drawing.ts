import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { type LayoutUnit, type UnitStatus, layoutText } from '@byh/layout';
import { FloorDrawing } from '@byh/layout/viewer';

import { SEAT_GAP, SEAT_SIZE, seatMarks } from './chairs';
import { TABLES_ENGLISH } from './english';

/** Draws the tables of a restaurant, or the spaces of a hall. */
@Component({
  selector: 'byh-tables-drawing',
  templateUrl: './tables-drawing.svg',
  styleUrl: './tables-drawing.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablesDrawing extends FloorDrawing {
  protected readonly text = layoutText('tables', TABLES_ENGLISH);
  protected readonly gap = SEAT_GAP;
  protected readonly seatSize = SEAT_SIZE;

  protected readonly units = computed(() =>
    this.placed().map((u) => ({
      ...u,
      seatsAt: u.shape === 'space' ? [] : seatMarks(u),
      fontSize: Math.min(1.15, (u.w * 1.45) / Math.max(1, u.label.length)),
      text: this.describe(u, this.stateWord(u)),
    })),
  );

  /** The line below the name of a space. */
  protected note(u: LayoutUnit & { status: UnitStatus; out: boolean }): string {
    if (u.status === 'booked' || (u.status === 'closed' && !u.out))
      return this.statusWord(u.status);
    const { outOfService } = this.view.category().words;
    if (!u.out) return this.text.upTo(u.seats);
    return u.w * 2 < outOfService.length ? this.text.out : outOfService;
  }

  /** From corner to corner of the table top. A round one has its corners further in. */
  protected cross({ shape, w, h }: LayoutUnit): string {
    const edge = shape === 'space' ? 0.5 : SEAT_GAP + 0.2;
    const x = shape === 'round' ? w / 2 - (w / 2 - SEAT_GAP) * Math.SQRT1_2 : edge;
    const y = shape === 'round' ? h / 2 - (h / 2 - SEAT_GAP) * Math.SQRT1_2 : edge;
    return `M${x} ${y}L${w - x} ${h - y}M${w - x} ${y}L${x} ${h - y}`;
  }

  private describe(u: LayoutUnit, state: string): string {
    return u.shape === 'space'
      ? this.text.space(u.label, u.seats, state)
      : this.text.table(u.label, u.seats, state);
  }
}
