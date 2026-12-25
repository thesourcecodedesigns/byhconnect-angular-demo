import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';

import { addDays, daysBetween, today } from '../../core/dates';
import type { Booking } from '../../core/models';
import { type GuestEdit, GuestChangesService } from '../../core/services/guest-changes.service';
import { ToastService } from '../../core/services/toast.service';
import { inr } from '../../ui/inr.pipe';

type Mode = 'edit' | 'extend';

/** Demo only: what the guest can do with this booking in the Book Your Hour app. */
@Component({
  selector: 'app-guest-demo',
  imports: [MatFormFieldModule, MatInputModule],
  template: `
    @let b = booking();
    @if (canEdit() || canExtend()) {
      <section class="panel">
        <h2 i18n>Demo: act as the guest</h2>
        <div class="row">
          @if (canEdit()) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="mode() === 'edit'"
              (click)="show('edit')"
              i18n
            >
              Change the booking
            </button>
          }
          @if (canExtend()) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="mode() === 'extend'"
              (click)="show('extend')"
              i18n
            >
              Ask to stay longer
            </button>
          }
        </div>
        @if (mode() === 'edit' && canEdit()) {
          <form class="stack" (submit)="$event.preventDefault(); change()">
            <mat-form-field>
              <mat-label>{{ b.kind === 'stay' ? texts.checkIn : texts.date }}</mat-label>
              <input
                matInput
                type="date"
                [min]="day"
                [value]="draft().start"
                (change)="move($any($event.target).value)"
              />
            </mat-form-field>
            @if (b.kind === 'stay') {
              <mat-form-field>
                <mat-label i18n>Check-out</mat-label>
                <input
                  matInput
                  type="date"
                  [min]="draft().start"
                  [value]="draft().end"
                  (change)="patch({ end: $any($event.target).value })"
                />
              </mat-form-field>
            } @else {
              <mat-form-field>
                <mat-label i18n>Time</mat-label>
                <input
                  matInput
                  type="time"
                  step="1800"
                  [value]="draft().time"
                  (change)="patch({ time: $any($event.target).value })"
                />
              </mat-form-field>
            }
            <mat-form-field>
              <mat-label i18n>Guests</mat-label>
              <input
                matInput
                type="number"
                min="1"
                [value]="draft().guests"
                (input)="patch({ guests: +$any($event.target).value })"
              />
            </mat-form-field>
            <p class="small muted" role="status">{{ editProblem() ?? editText() }}</p>
            <button type="submit" class="btn" [disabled]="!!editProblem()" i18n>
              Change as the guest
            </button>
          </form>
        }
        @if (mode() === 'extend' && canExtend()) {
          <form class="stack" (submit)="$event.preventDefault(); ask()">
            @if (b.kind === 'stay') {
              <mat-form-field>
                <mat-label i18n>New check-out</mat-label>
                <input
                  matInput
                  type="date"
                  [min]="b.end"
                  [value]="longer().end"
                  (change)="longer.set({ end: $any($event.target).value, hours: b.hours })"
                />
              </mat-form-field>
            } @else {
              <mat-form-field>
                <mat-label i18n>Hours in all</mat-label>
                <input
                  matInput
                  type="number"
                  [min]="b.hours! + 1"
                  [value]="longer().hours"
                  (input)="longer.set({ end: b.end, hours: +$any($event.target).value })"
                />
              </mat-form-field>
            }
            <p class="small muted" role="status">{{ extendProblem() ?? extendText() }}</p>
            <button type="submit" class="btn" [disabled]="!!extendProblem()" i18n>
              Ask as the guest
            </button>
          </form>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestDemoComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    checkIn: $localize`Check-in`,
    date: $localize`Date`,
  };

  readonly booking = input.required<Booking>();
  private readonly service = inject(GuestChangesService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly day = today();
  protected readonly mode = signal<Mode | null>(null);
  protected readonly canEdit = computed(() => this.service.canEdit(this.booking()));
  protected readonly canExtend = computed(
    () => this.service.canExtend(this.booking()) && !this.booking().extend,
  );

  protected readonly draft = linkedSignal<GuestEdit>(() => {
    const { start, end, time, guests } = this.booking();
    return { start, end, time, guests };
  });
  protected readonly editProblem = computed(() =>
    this.service.editProblem(this.booking(), this.draft()),
  );
  protected readonly editText = computed(() => {
    const { difference } = this.service.editQuote(this.booking(), this.draft());
    if (difference > 0)
      return $localize`The guest pays ${inr(difference)}:amount: more in the app.`;
    return difference < 0
      ? $localize`The guest gets ${inr(-difference)}:amount: back.`
      : $localize`Nothing more to pay in the app.`;
  });

  protected readonly longer = linkedSignal(() => {
    const b = this.booking();
    return b.kind === 'stay'
      ? { end: addDays(b.end, 1), hours: b.hours }
      : { end: b.end, hours: (b.hours ?? 0) + 1 };
  });
  protected readonly extendProblem = computed(() =>
    this.service.extendProblem(this.booking(), this.longer()),
  );
  protected readonly extendText = computed(
    () =>
      $localize`Adds ${inr(this.service.extendPrice(this.booking(), this.longer()).extra)}:amount:.`,
  );

  protected show(mode: Mode): void {
    this.mode.update((now) => (now === mode ? null : mode));
  }

  protected patch(change: Partial<GuestEdit>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  /** The visit keeps its length when it moves to another day. */
  protected move(start: string): void {
    if (!start) return;
    const d = this.draft();
    this.patch({ start, end: addDays(start, Math.max(0, daysBetween(d.start, d.end))) });
  }

  protected change(): void {
    const result = this.service.edit(this.booking().id, this.draft());
    if ('problem' in result) {
      this.toast.show(result.problem);
      return;
    }
    this.mode.set(null);
    this.toast.show($localize`Changed. This new booking takes the place of the old one.`);
    void this.router.navigate(['/bookings', result.bookingId]);
  }

  protected ask(): void {
    const problem = this.service.askLonger(this.booking().id, this.longer());
    this.toast.show(
      problem ?? $localize`Asked. The property can now answer at the top of this page.`,
    );
    if (!problem) this.mode.set(null);
  }
}
