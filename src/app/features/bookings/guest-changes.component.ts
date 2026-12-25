import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Booking } from '../../core/models';
import { GuestChangesService } from '../../core/services/guest-changes.service';
import { ToastService } from '../../core/services/toast.service';
import { bookingWhen } from '../../ui/booking-text';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';

/** What the guest changed or asks for: a request to stay longer, and the booking before or after. */
@Component({
  selector: 'app-guest-changes',
  imports: [DatePipe, IconComponent, RouterLink],
  template: `
    @let b = booking();
    @if (b.extend; as e) {
      <div class="notice notice--wait">
        <app-icon name="clock" />
        <div>
          <strong>The guest wants to stay longer</strong>
          <p>
            Until {{ wanted() }}, not {{ current() }}. {{ service.extendPays(b) }} Asked
            {{ e.at | date: 'd MMM, h:mm a' }}.
          </p>
          @if (problem(); as why) {
            <p class="strong">{{ why }}</p>
          }
        </div>
      </div>
      <div class="row">
        <button type="button" class="btn btn--accent" [disabled]="!!problem()" (click)="accept()">
          Accept longer visit
        </button>
        <button type="button" class="btn btn--outline" (click)="decline()">Decline</button>
      </div>
    }
    @if (before(); as old) {
      <p class="notice">
        <app-icon name="history" />
        <span
          >The guest changed this booking. It was {{ when(old) }}, for {{ old.guests }}
          {{ old.guests === 1 ? 'guest' : 'guests' }}.
          <a class="link" [routerLink]="['/bookings', old.id]"
            >Open the earlier booking {{ old.code }}</a
          ></span
        >
      </p>
    }
    @if (after(); as next) {
      <p class="notice">
        <app-icon name="history" />
        <span
          >The guest changed this to {{ when(next) }}, for {{ next.guests }}
          {{ next.guests === 1 ? 'guest' : 'guests' }}. The payment moved with it.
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
  readonly booking = input.required<Booking>();
  protected readonly service = inject(GuestChangesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly when = bookingWhen;
  protected readonly before = computed(() => this.service.linked(this.booking().replaces));
  protected readonly after = computed(() => this.service.linked(this.booking().replacedBy));
  protected readonly current = computed(() => this.service.endText(this.booking()));
  protected readonly wanted = computed(() =>
    this.service.endText({ ...this.booking(), ...this.booking().extend! }),
  );
  protected readonly problem = computed(() =>
    this.service.extendProblem(this.booking(), this.booking().extend!),
  );

  protected accept(): void {
    this.toast.show(
      this.service.acceptLonger(this.booking().id) ?? 'Extended. The guest has been told.',
    );
  }

  protected async decline(): Promise<void> {
    const reason = await this.confirm.ask({
      title: `Decline ${this.booking().guestName}’s longer visit?`,
      body: 'The booking stays as it is, and the guest is told.',
      action: 'Decline',
      reasons: ['Already booked by someone else', 'Closed at that time', 'Maintenance is planned'],
    });
    if (!reason) return;
    this.service.declineLonger(this.booking().id, reason);
    this.toast.show('Declined. The booking stays as it is.');
  }
}
