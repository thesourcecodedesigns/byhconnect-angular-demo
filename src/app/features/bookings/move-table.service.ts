import {
  ChangeDetectionStrategy,
  Component,
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';

import type { Booking } from '../../core/models';
import { BookingsService, type FreeTable } from '../../core/services/bookings.service';
import { ToastService } from '../../core/services/toast.service';
import { BookingWhenPipe } from '../../ui/booking-text';

@Component({
  selector: 'app-move-table-dialog',
  imports: [BookingWhenPipe, MatDialogModule],
  template: `
    <h2 mat-dialog-title i18n>Move {{ booking.guestName }} to another table</h2>
    <mat-dialog-content>
      <p i18n>
        Now at {{ now }}, {{ booking | bookingWhen }}, {{ booking.guests }}
        {{ booking.guests === 1 ? texts.guest : texts.guests }}. These tables are free then and big
        enough.
      </p>
      @for (f of floors(); track f.name) {
        <div class="floor" role="group" [attr.aria-label]="f.name">
          <h3>{{ f.name }}</h3>
          <div class="row">
            @for (t of f.tables; track t.unitId) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="t.unitId === picked()"
                (click)="picked.set(t.unitId)"
              >
                {{ t.label }}, {{ t.seats }} {{ t.seats === 1 ? texts.seat : texts.seats }}
              </button>
            }
          </div>
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button type="button" class="btn btn--text" mat-dialog-close i18n>Go back</button>
      <button type="button" class="btn" [disabled]="!picked()" (click)="move()" i18n>
        Move booking
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      display: grid;
      gap: 1rem;
      padding-bottom: 1.25rem !important;
    }
    .floor {
      display: grid;
      gap: 0.5rem;
    }
    mat-dialog-actions {
      gap: 0.5rem;
      padding: 0 1.5rem 1.25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class MoveTableDialogComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    guest: $localize`guest`,
    guests: $localize`guests`,
    seat: $localize`seat`,
    seats: $localize`seats`,
  };

  protected readonly booking = inject<Booking>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef);
  private readonly service = inject(BookingsService);
  private readonly toast = inject(ToastService);
  protected readonly now = this.service.unitName(this.booking);
  protected readonly picked = signal('');

  protected readonly floors = computed(() => {
    const out = new Map<string, FreeTable[]>();
    // The smallest table that fits comes first, so that large ones stay free.
    const free = this.service.freeTables(this.booking).sort((a, b) => a.seats - b.seats);
    for (const t of free) out.set(t.floor, [...(out.get(t.floor) ?? []), t]);
    return [...out].map(([name, tables]) => ({ name, tables }));
  });

  protected move(): void {
    const problem = this.service.moveTable(this.booking.id, this.picked());
    if (problem) {
      this.picked.set('');
      this.toast.show(problem);
      return;
    }
    this.ref.close();
    const moved = this.service.byId(this.booking.id)!;
    this.toast.show(
      $localize`${moved.guestName}:guestName: is now at ${this.service.unitName(moved)}:moved:`,
    );
  }
}

/** Moves a table booking to another table at the same time. */
@Injectable({ providedIn: 'root' })
export class MoveTableService {
  private readonly dialog = inject(MatDialog);
  private readonly bookings = inject(BookingsService);
  private readonly toast = inject(ToastService);

  open(b: Booking): void {
    const problem = this.bookings.moveProblem(b);
    if (problem) this.toast.show(problem);
    else this.dialog.open(MoveTableDialogComponent, { data: b, width: '34rem' });
  }
}
