import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { countOf } from '../../core/data/app-settings';
import { DEMO_GUEST, DEMO_ID } from '../../core/data/oversight-seed';
import { addDays, daysBetween } from '../../core/dates';
import type { AppPayMethod, Property, RoomType } from '../../core/models';
import { SettingsService } from '../../core/services/settings.service';
import { StaysService } from '../../core/services/stays.service';
import { TokensService } from '../../core/services/tokens.service';
import { ToastService } from '../../core/services/toast.service';
import { sharedIdText } from '../../ui/booking-text';
import { inr } from '../../ui/inr.pipe';
import { PriceBreakdownComponent } from '../../ui/price-breakdown.component';

/** The guest's checkout for a room at phone size: dates, how to pay, a coupon and the price. */
@Component({
  selector: 'app-stay-checkout',
  imports: [MatDialogModule, PriceBreakdownComponent],
  template: `
    <div class="phone">
      <header>
        <h2>{{ data.room.name }}</h2>
        <label
          ><ng-container i18n>Check-in</ng-container>
          <input
            type="date"
            [min]="data.from"
            [value]="start()"
            (change)="setStart($any($event.target).value)"
          />
        </label>
        <label
          ><ng-container i18n>Check-out</ng-container>
          <input
            type="date"
            [min]="start()"
            [value]="end()"
            (change)="end.set($any($event.target).value)"
          />
        </label>
        <label
          ><ng-container i18n>Rooms</ng-container>
          <select (change)="units.set(+$any($event.target).value)">
            @for (n of roomChoices; track n) {
              <option [value]="n">{{ n }}</option>
            }
          </select>
        </label>
        <label
          ><ng-container i18n>Pay</ng-container>
          <select (change)="pay.set($any($event.target).value)">
            @for (w of ways; track w.id) {
              <option [value]="w.id" [selected]="w.id === pay()">{{ w.label }}</option>
            }
          </select>
        </label>
        <label class="wide"
          ><ng-container i18n>Coupon code</ng-container>
          <input
            type="text"
            maxlength="20"
            autocomplete="off"
            autocapitalize="characters"
            [attr.aria-invalid]="!!quote().couponProblem"
            [value]="code()"
            (input)="code.set($any($event.target).value)"
          />
        </label>
        <label class="wide"
          ><ng-container i18n>ID for faster check-in</ng-container>
          <select (change)="shareId.set($any($event.target).value === 'share')">
            <option value="share">{{ savedId }}</option>
            <option value="later" i18n>Show my ID at check-in</option>
          </select>
        </label>
        @if (tokens() && pay() !== 'property') {
          <label class="wide"
            ><ng-container i18n>Tokens</ng-container>
            <select (change)="useTokens.set($any($event.target).value === 'use')">
              <option value="keep" i18n>Keep my tokens</option>
              <option value="use" i18n>Use {{ tokens() }} tokens</option>
            </select>
          </label>
        }
      </header>
      <div class="plan" aria-live="polite">
        @if (problem() ?? quote().couponProblem; as why) {
          <p class="notice notice--bad">
            <span>{{ why }}</span>
          </p>
        }
        @if (!problem()) {
          <app-price-breakdown kind="stay" [parts]="quote().parts" [detail]="detail()" />
        }
      </div>
      <footer aria-live="polite">
        @if (problem()) {
          <p i18n>Choose other dates</p>
        } @else {
          <p>
            <strong>{{ footer().main }}</strong>
          </p>
          <p class="small">{{ footer().more }}</p>
        }
      </footer>
    </div>
    <mat-dialog-actions align="end">
      <button
        type="button"
        class="btn"
        [disabled]="!data.canBook || !!problem() || !!quote().couponProblem"
        (click)="book()"
        i18n
      >
        Demo: book as a guest
      </button>
      <button type="button" class="btn btn--outline" mat-dialog-close i18n>Close</button>
    </mat-dialog-actions>
  `,
  styleUrl: '../spaces/guest-phone.scss',
  styles: `
    input[type='text'] {
      text-transform: uppercase;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StayCheckoutComponent {
  protected readonly data = inject<{
    property: Property;
    room: RoomType;
    date: string;
    /** The first date guests can book. */
    from: string;
    canBook: boolean;
  }>(MAT_DIALOG_DATA);
  private readonly stays = inject(StaysService);
  private readonly wallet = inject(TokensService);
  private readonly toast = inject(ToastService);
  private readonly settings = inject(SettingsService);
  private readonly ref = inject(MatDialogRef);

  protected readonly roomChoices = Array.from(
    { length: Math.min(5, this.data.room.units) },
    (_, i) => i + 1,
  );
  protected readonly ways = [
    { id: 'UPI', label: $localize`Now, by UPI` },
    { id: 'Card', label: $localize`Now, by card` },
    { id: 'Net banking', label: $localize`Now, by net banking` },
    { id: 'property', label: $localize`At the property` },
  ].filter(
    ({ id }) => this.data.property.policies.payment !== (id === 'property' ? 'now' : 'property'),
  );

  protected readonly start = signal(this.data.date);
  protected readonly end = signal(addDays(this.data.date, 1));
  protected readonly units = signal(1);
  protected readonly pay = signal<AppPayMethod | 'property'>(
    this.ways[0].id as AppPayMethod | 'property',
  );
  protected readonly code = signal('');
  protected readonly savedId = sharedIdText(DEMO_ID);
  protected readonly shareId = signal(true);
  /** What the demo guest can use on this order. */
  protected readonly tokens = computed(() => this.wallet.usable(DEMO_GUEST.id));
  protected readonly useTokens = signal(false);

  private readonly request = computed(() => {
    const way = this.pay();
    return {
      propertyId: this.data.property.id,
      roomTypeId: this.data.room.id,
      start: this.start(),
      end: this.end(),
      units: this.units(),
      guests: Math.min(2, this.data.room.maxGuests) * this.units(),
      payMethod: way === 'property' ? null : way,
      code: this.code(),
      shareId: this.shareId(),
      tokens: this.useTokens() ? this.tokens() : 0,
    };
  });
  protected readonly problem = computed(() => this.stays.problem(this.request()));
  protected readonly quote = computed(() => this.stays.quote(this.request()));
  protected readonly detail = computed(() =>
    [
      countOf(daysBetween(this.start(), this.end()), 'night'),
      ...(this.units() > 1 ? [countOf(this.units(), $localize`room`)] : []),
    ].join(', '),
  );
  protected readonly footer = computed(() => {
    const { total } = this.quote();
    if (this.pay() === 'property')
      return {
        main: $localize`Pay ${inr(total)}:amount: at the property`,
        more: $localize`No prepayment needed`,
      };
    return this.data.property.acceptFirst
      ? {
          main: $localize`Pay ${inr(total)}:amount: once accepted`,
          more: $localize`The property answers first`,
        }
      : {
          main: $localize`Pay ${inr(total)}:amount: now`,
          more: $localize`Nothing is left to pay at the property`,
        };
  });

  protected setStart(value: string): void {
    this.start.set(value);
    if (value && this.end() <= value) this.end.set(addDays(value, 1));
  }

  protected book(): void {
    const result = this.stays.book(this.request());
    if ('problem' in result) {
      this.toast.show(result.problem);
      return;
    }
    this.ref.close();
    this.toast.show(
      this.data.property.acceptFirst
        ? $localize`Request sent. The property has ${countOf(this.settings.all().acceptHours, $localize`hour`)}:acceptHours: to answer.`
        : $localize`Booked. See it under Bookings.`,
    );
  }
}
