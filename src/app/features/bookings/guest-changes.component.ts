import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Booking } from '../../core/models';
import { GuestChangesService } from '../../core/services/guest-changes.service';
import { ToastService } from '../../core/services/toast.service';
import { bookingWhen } from '../../ui/booking-text';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';

/** What the guest changed or asks for: a request to stay longer, and the booking before or after. */
@Component({
  selector: 'app-guest-changes',
  imports: [DatePipe, IconComponent, InrPipe, RouterLink],
  template: `
    @let b = booking();
    @if (b.extend; as e) {
      <div class="notice notice--wait">
        <app-icon name="clock" />
        <div>
          @if (e.payBy) {
            <strong i18n>You accepted a longer visit</strong>
            <p i18n>
              Until {{ wanted() }}, not {{ current() }}. The guest has until
              {{ e.payBy | date: 'd MMM, h:mm a' }} to pay {{ e.extra | inr }} in the app. The time
              is held for them until then.
            </p>
          } @else {
            <strong i18n>The guest wants to stay longer</strong>
            <p i18n>
              Until {{ wanted() }}, not {{ current() }}. {{ service.extendPays(b) }} Asked
              {{ e.at | date: 'd MMM, h:mm a' }}.
            </p>
            @if (problem(); as why) {
              <p class="strong">{{ why }}</p>
            }
          }
        </div>
      </div>
      @if (!e.payBy) {
        <div class="row">
          <button
            type="button"
            class="btn btn--accent"
            [disabled]="!!problem()"
            (click)="accept()"
            i18n
          >
            Accept longer visit
          </button>
          <button type="button" class="btn btn--outline" (click)="decline()" i18n>Decline</button>
        </div>
      }
    }
    @if (before(); as old) {
      <p class="notice">
        <app-icon name="history" />
        <span i18n
          >The guest changed this booking. It was {{ when(old) }}, for {{ old.guests }}
          {{ old.guests === 1 ? texts.guest : texts.guests }}.
          <a class="link" [routerLink]="['/bookings', old.id]"
            >Open the earlier booking {{ old.code }}</a
          ></span
        >
      </p>
    }
    @if (after(); as next) {
      <p class="notice">
        <app-icon name="history" />
        <span i18n
          >The guest changed this to {{ when(next) }}, for {{ next.guests }}
          {{ next.guests === 1 ? texts.guest : texts.guests }}. The payment moved with it.
          <a class="link" [routerLink]="['/bookings', next.id]"
            >Open the new booking {{ next.code }}</a
          ></span
        >
      </p>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestChangesComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    guest: $localize`guest`,
    guests: $localize`guests`,
  };

  readonly booking = input.required<Booking>();
  protected readonly service = inject(GuestChangesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly when = bookingWhen;
  protected readonly before = computed(() => this.service.linked(this.booking().replaces));
  protected readonly after = computed(() => this.service.linked(this.booking().replacedBy));
  protected readonly current = computed(() => this.service.endText(this.booking()));
  protected readonly wanted = computed(() =>
    this.service.endText({
      ...this.booking(),
      late: undefined,
      ...this.booking().extend!,
    }),
  );
  protected readonly problem = computed(() =>
    this.service.extendProblem(this.booking(), this.booking().extend!),
  );

  protected accept(): void {
    const problem = this.service.acceptLonger(this.booking().id);
    this.toast.show(
      problem ??
        (this.booking().payment === 'prepaid'
          ? $localize`Accepted. The guest has been told.`
          : $localize`Extended. The guest has been told.`),
    );
  }

  protected async decline(): Promise<void> {
    const reason = await this.confirm.ask({
      title: $localize`Decline ${this.booking().guestName}:guestName:’s longer visit?`,
      body: $localize`The booking stays as it is, and the guest is told.`,
      action: $localize`Decline`,
      reasons: [
        $localize`Already booked by someone else`,
        $localize`Closed at that time`,
        $localize`Maintenance is planned`,
      ],
    });
    if (!reason) return;
    this.service.declineLonger(this.booking().id, reason);
    this.toast.show($localize`Declined. The booking stays as it is.`);
  }
}
