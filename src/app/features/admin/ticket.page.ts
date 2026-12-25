import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { MockStore } from '../../core/data/mock-store';
import { AdminBookingsService } from '../../core/services/admin-bookings.service';
import { SessionService } from '../../core/services/session.service';
import { SupportService, TICKET_LABELS } from '../../core/services/support.service';
import { ToastService } from '../../core/services/toast.service';
import { BookingWhenPipe } from '../../ui/booking-text';
import { RefundTrackComponent } from '../../ui/refund-track.component';
import { StatusTagComponent } from '../../ui/status-tag.component';

/** One question from a guest, with everything said so far. */
@Component({
  selector: 'app-ticket-page',
  imports: [
    BookingWhenPipe,
    DatePipe,
    MatFormFieldModule,
    MatInputModule,
    RefundTrackComponent,
    RouterLink,
    StatusTagComponent,
  ],
  template: `
    @if (ticket(); as t) {
      <div class="page">
        <div class="page-head">
          <div>
            <h1>{{ t.title }}</h1>
            <p>
              Ticket <span class="num">{{ t.code }}</span>, {{ t.topic }}, opened
              {{ t.openedAt | date: 'd MMM y, h:mm a' }}
            </p>
          </div>
          <span class="tag" [class]="labels[t.status].tone">{{ labels[t.status].label }}</span>
        </div>
        <div class="cols-main">
          <div class="stack" style="gap: 1.5rem">
            <section class="panel">
              <h2>Messages</h2>
              <ol class="stack">
                @for (m of t.messages; track $index) {
                  <li [class.ours]="m.from === 'us'">
                    <p class="said">{{ m.text }}</p>
                    <p class="small muted">
                      {{ m.by }}{{ m.from === 'us' ? ', Book Your Hour' : '' }},
                      {{ m.at | date: 'd MMM, h:mm a' }}
                    </p>
                  </li>
                }
              </ol>
              @if (canChange()) {
                @if (t.status === 'resolved') {
                  <div>
                    <button type="button" class="btn btn--outline" (click)="service.reopen(t.id)">
                      Open again
                    </button>
                  </div>
                } @else {
                  <form class="stack" (submit)="$event.preventDefault(); reply()">
                    <mat-form-field>
                      <mat-label>Reply to the guest</mat-label>
                      <textarea
                        matInput
                        rows="3"
                        maxlength="1000"
                        [value]="text()"
                        (input)="text.set($any($event.target).value)"
                      ></textarea>
                    </mat-form-field>
                    <div class="row">
                      <button type="submit" class="btn" [disabled]="!text().trim()">
                        Send reply
                      </button>
                      <button type="button" class="btn btn--outline" (click)="resolve()">
                        {{ text().trim() ? 'Send and resolve' : 'Resolve' }}
                      </button>
                    </div>
                  </form>
                }
              }
              <p>
                <button type="button" class="link small" (click)="demoReply()">
                  Demo: write as the guest
                </button>
              </p>
            </section>
            <section class="panel">
              <h2>Notes</h2>
              <p class="small muted">Only Book Your Hour sees these.</p>
              @if (t.notes.length) {
                <ol class="stack">
                  @for (n of t.notes; track $index) {
                    <li>
                      <p class="said">{{ n.text }}</p>
                      <p class="small muted">{{ n.by }}, {{ n.at | date: 'd MMM, h:mm a' }}</p>
                    </li>
                  }
                </ol>
              }
              @if (canChange()) {
                <form class="stack" (submit)="$event.preventDefault(); addNote()">
                  <mat-form-field>
                    <mat-label>Add a note</mat-label>
                    <textarea
                      matInput
                      rows="2"
                      maxlength="600"
                      [value]="note()"
                      (input)="note.set($any($event.target).value)"
                    ></textarea>
                  </mat-form-field>
                  <div>
                    <button type="submit" class="btn btn--outline" [disabled]="!note().trim()">
                      Save note
                    </button>
                  </div>
                </form>
              }
            </section>
          </div>
          <div class="stack" style="gap: 1.5rem">
            <section class="panel">
              <h2>Looked after by</h2>
              <p>{{ service.ownerName(t) ?? 'Nobody yet' }}</p>
              @if (canChange() && t.status !== 'resolved' && !mine()) {
                <button type="button" class="btn btn--outline" (click)="service.take(t.id)">
                  Take this ticket
                </button>
              }
            </section>
            <section class="panel">
              <h2>Guest</h2>
              @if (guest(); as g) {
                @if (session.can('guests', 'see')) {
                  <a class="link" [routerLink]="['/admin/guests', g.id]">{{ g.name }}</a>
                } @else {
                  <strong>{{ g.name }}</strong>
                }
                <p class="small muted num">{{ g.phone }}</p>
                <p class="small muted">{{ g.email }}</p>
              }
            </section>
            @if (row(); as r) {
              <section class="panel">
                <h2>Booking</h2>
                <p>
                  <strong>{{ r.property.name }}</strong>
                </p>
                <p>{{ r.booking | bookingWhen }}</p>
                <p class="row">
                  <span class="num">{{ r.booking.code }}</span>
                  <app-status-tag
                    [status]="r.booking.status"
                    [kind]="r.booking.kind"
                    viewer="platform"
                  />
                </p>
                <app-refund-track [bookingId]="r.booking.id" />
                @if (session.can('bookings', 'see')) {
                  <a class="btn btn--outline" [routerLink]="['/admin/bookings', r.booking.id]"
                    >Open the booking</a
                  >
                }
              </section>
            }
          </div>
        </div>
      </div>
    } @else {
      <div class="page">
        <h1>Ticket not found</h1>
        <p><a class="link" routerLink="/admin/tickets">All tickets</a></p>
      </div>
    }
  `,
  styles: `
    .said {
      max-width: 65ch;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .ours {
      padding-left: 1rem;
      border-left: 3px solid var(--byh-border-control);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketPage {
  readonly id = input.required<string>();

  protected readonly session = inject(SessionService);
  protected readonly service = inject(SupportService);
  private readonly bookings = inject(AdminBookingsService);
  private readonly store = inject(MockStore);
  private readonly toast = inject(ToastService);

  protected readonly labels = TICKET_LABELS;
  protected readonly canChange = computed(() => this.session.can('support'));
  protected readonly ticket = computed(() => this.service.byId(this.id()));
  protected readonly mine = computed(() => this.ticket()?.owner === this.session.account()?.email);
  protected readonly guest = computed(() =>
    this.store
      .select('guests')()
      .find((g) => g.id === this.ticket()?.guestId),
  );
  protected readonly row = computed(() => this.bookings.byId(this.ticket()?.bookingId ?? ''));
  protected readonly text = signal('');
  protected readonly note = signal('');

  protected reply(): void {
    this.service.reply(this.id(), this.text());
    this.text.set('');
    this.toast.show('Sent. The guest sees it in the app.');
  }

  protected resolve(): void {
    if (this.text().trim()) this.reply();
    this.service.resolve(this.id());
    this.toast.show('Resolved');
  }

  protected demoReply(): void {
    this.service.guestWrites(this.id(), 'Thank you. I have one more question about this.');
  }

  protected addNote(): void {
    this.service.note(this.id(), this.note());
    this.note.set('');
  }
}
