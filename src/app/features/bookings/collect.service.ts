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
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';

import { billOf, toCollect } from '../../core/data/bill';
import type { Booking, VenuePayMethod } from '../../core/models';
import { BookingsService, type Collection } from '../../core/services/bookings.service';
import { ToastService } from '../../core/services/toast.service';
import { KIND_TEXT } from '../../ui/booking-text';
import { InrPipe } from '../../ui/inr.pipe';

interface Ask {
  booking: Booking;
  /** The visit ends too, so the payment can wait. */
  finishing: boolean;
}

@Component({
  selector: 'app-collect-dialog',
  imports: [InrPipe, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    @let b = data.booking;
    <h2 mat-dialog-title>
      {{ b.kind === 'table' ? 'Enter the food bill' : 'Take the payment' }}
    </h2>
    <mat-dialog-content>
      @if (b.kind === 'table') {
        @if (b.price.promotion; as offer) {
          <p>Take {{ offer.percent }}% off first: this guest booked with {{ offer.name }}.</p>
        }
        <mat-form-field appearance="outline">
          <mat-label>Food bill, with tax</mat-label>
          <span matTextPrefix>₹&nbsp;</span>
          <input
            matInput
            inputmode="numeric"
            maxlength="7"
            autocomplete="off"
            (input)="typed.set($any($event.target).value)"
          />
        </mat-form-field>
      }
      <dl class="facts num" aria-live="polite">
        @if (sum(); as s) {
          <dt>{{ b.kind === 'table' ? 'Food bill' : 'Total' }}</dt>
          <dd>{{ s.total! | inr }}</dd>
          @if (s.inApp + s.refunded; as paid) {
            <dt>{{ b.kind === 'table' ? 'Hold already paid' : 'Paid in the app' }}</dt>
            <dd>−{{ paid | inr }}</dd>
          }
          <dt>To collect</dt>
          <dd class="strong">{{ s.pending! | inr }}</dd>
        }
      </dl>
      @if (sum()?.pending !== 0) {
        <mat-form-field appearance="outline">
          <mat-label>How the guest paid</mat-label>
          <mat-select [value]="method()" (valueChange)="method.set($event)">
            @for (m of methods; track m) {
              <mat-option [value]="m">{{ m }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button type="button" class="btn btn--text" mat-dialog-close>Go back</button>
      @if (data.finishing) {
        <button type="button" class="btn btn--outline" (click)="ref.close('later')">
          Finish, collect later
        </button>
      }
      <button type="button" class="btn" [disabled]="!sum()" (click)="save()">
        {{ data.finishing ? 'Paid, finish' : 'Record payment' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      display: grid;
      gap: 1rem;
      padding-bottom: 1.25rem !important;
    }
    mat-dialog-actions {
      gap: 0.5rem;
      padding: 0 1.5rem 1.25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class CollectDialogComponent {
  protected readonly data = inject<Ask>(MAT_DIALOG_DATA);
  protected readonly ref =
    inject<MatDialogRef<CollectDialogComponent, Collection | 'later'>>(MatDialogRef);
  private readonly service = inject(BookingsService);
  protected readonly methods: VenuePayMethod[] = ['Cash', 'Card', 'UPI'];
  protected readonly method = signal<VenuePayMethod>('UPI');
  protected readonly typed = signal('');
  private readonly bill = computed(() => Number(this.typed().replace(/[,\s]/g, '')));

  /** The sums, or null until a proper food bill is typed. */
  protected readonly sum = computed(() => {
    const b = this.data.booking;
    if (b.kind !== 'table') return billOf(b);
    return this.service.foodBillProblem(this.bill()) ? null : billOf({ ...b, bill: this.bill() });
  });

  protected save(): void {
    const table = this.data.booking.kind === 'table';
    this.ref.close({ method: this.method(), ...(table ? { bill: this.bill() } : {}) });
  }
}

/** Ends visits and records what guests pay at the property. */
@Injectable({ providedIn: 'root' })
export class CollectService {
  private readonly dialog = inject(MatDialog);
  private readonly bookings = inject(BookingsService);
  private readonly toast = inject(ToastService);

  /** Asks for the payment first when there is one to take. */
  async finish(b: Booking): Promise<void> {
    const paid = toCollect(b) ? await this.ask({ booking: b, finishing: true }) : 'later';
    if (!paid) return;
    this.bookings.complete(b.id, paid === 'later' ? undefined : paid);
    this.toast.show(`${b.guestName} ${KIND_TEXT[b.kind].left}`);
  }

  async record(b: Booking): Promise<void> {
    const paid = await this.ask({ booking: b, finishing: false });
    if (!paid || paid === 'later') return;
    this.bookings.collect(b.id, paid);
    this.toast.show('Payment recorded');
  }

  private ask(data: Ask): Promise<Collection | 'later' | undefined> {
    return firstValueFrom(
      this.dialog
        .open<CollectDialogComponent, Ask, Collection | 'later'>(CollectDialogComponent, {
          data,
          width: '28rem',
        })
        .afterClosed(),
    );
  }
}
