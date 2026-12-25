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
import { TermPipe } from '../../ui/term.pipe';

interface Ask {
  booking: Booking;
  /** The visit ends too, so the payment can wait. */
  finishing: boolean;
}

@Component({
  selector: 'app-collect-dialog',
  imports: [
    TermPipe,
    InrPipe,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    @let b = data.booking;
    <h2 mat-dialog-title>
      {{ b.kind === 'table' ? texts.enterTheFoodBill : texts.takeThePayment }}
    </h2>
    <mat-dialog-content>
      @if (b.kind === 'table') {
        @if (b.price.promotion; as offer) {
          <p i18n>Take {{ offer.percent }}% off first: this guest booked with {{ offer.name }}.</p>
        }
        <mat-form-field appearance="outline">
          <mat-label i18n>Food bill, with tax</mat-label>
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
          <dt>{{ b.kind === 'table' ? texts.foodBill : texts.total }}</dt>
          <dd>{{ s.total! | inr }}</dd>
          @if (s.inApp + s.refunded; as paid) {
            <dt>{{ b.kind === 'table' ? texts.holdAlreadyPaid : texts.paidInTheApp }}</dt>
            <dd>−{{ paid | inr }}</dd>
          }
          <dt i18n>To collect</dt>
          <dd class="strong">{{ s.pending! | inr }}</dd>
        }
      </dl>
      @if (sum()?.pending !== 0) {
        <mat-form-field appearance="outline">
          <mat-label i18n>How the guest paid</mat-label>
          <mat-select [value]="method()" (valueChange)="method.set($event)">
            @for (m of methods; track m) {
              <mat-option [value]="m">{{ m | term }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button type="button" class="btn btn--text" mat-dialog-close i18n>Go back</button>
      @if (data.finishing) {
        <button type="button" class="btn btn--outline" (click)="ref.close('later')" i18n>
          Finish, collect later
        </button>
      }
      <button type="button" class="btn" [disabled]="!sum()" (click)="save()">
        {{ data.finishing ? texts.paidFinish : texts.recordPayment }}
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
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    enterTheFoodBill: $localize`Enter the food bill`,
    takeThePayment: $localize`Take the payment`,
    foodBill: $localize`Food bill`,
    total: $localize`Total`,
    holdAlreadyPaid: $localize`Hold already paid`,
    paidInTheApp: $localize`Paid in the app`,
    paidFinish: $localize`Paid, finish`,
    recordPayment: $localize`Record payment`,
  };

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
    this.toast.show($localize`Payment recorded`);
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
