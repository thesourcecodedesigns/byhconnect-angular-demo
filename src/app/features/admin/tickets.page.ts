import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { MockStore } from '../../core/data/mock-store';
import type { SupportTicket } from '../../core/models';
import { HelpService } from '../../core/services/help.service';
import { SessionService } from '../../core/services/session.service';
import { SupportService, TICKET_LABELS } from '../../core/services/support.service';
import { IconComponent } from '../../ui/icon.component';
import { TermPipe } from '../../ui/term.pipe';

type Tab = 'open' | 'in-progress' | 'mine' | 'resolved';

/** Questions from guests, the one that has waited longest first. */
@Component({
  selector: 'app-tickets-page',
  imports: [
    TermPipe,
    DatePipe,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Support tickets</h1>
          <p i18n>
            Questions from guests. Complaints that need a refund decision belong in Refunds &amp;
            disputes.
          </p>
        </div>
        @if (session.can('support') && !writing()) {
          <button type="button" class="btn btn--accent" (click)="writing.set(true)" i18n>
            <app-icon name="plus" />New ticket
          </button>
        }
      </div>
      @if (writing()) {
        <form class="panel" (submit)="$event.preventDefault(); create()">
          <div>
            <h2 i18n>New ticket</h2>
            <p class="small muted" i18n>For a question that came in by phone or email.</p>
          </div>
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Guest’s mobile or booking code</mat-label>
              <input
                matInput
                maxlength="20"
                autocomplete="off"
                [value]="who()"
                (input)="who.set($any($event.target).value)"
              />
              <mat-hint>{{ match()?.text ?? texts.noGuestFoundYet }}</mat-hint>
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>About</mat-label>
              <mat-select [value]="topic()" (valueChange)="topic.set($event)">
                @for (t of help.topics(); track t.id) {
                  <mat-option [value]="t.name">{{ t.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label i18n>Short title</mat-label>
            <input
              matInput
              maxlength="80"
              autocomplete="off"
              [value]="title()"
              (input)="title.set($any($event.target).value)"
            />
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>What the guest asks</mat-label>
            <textarea
              matInput
              rows="3"
              maxlength="1000"
              [value]="text()"
              (input)="text.set($any($event.target).value)"
            ></textarea>
          </mat-form-field>
          <div class="row">
            <button
              type="submit"
              class="btn"
              [disabled]="!match() || !title().trim() || !text().trim()"
              i18n
            >
              Open ticket
            </button>
            <button type="button" class="btn btn--text" (click)="writing.set(false)" i18n>
              Close
            </button>
          </div>
        </form>
      }
      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="row" role="group" aria-label="Show" i18n-aria-label>
            @for (t of tabs(); track t.id) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="tab() === t.id"
                (click)="tab.set(t.id)"
              >
                {{ t.label }} <span class="num">{{ t.count }}</span>
              </button>
            }
          </div>
        </div>
        <ul class="list">
          @for (t of rows(); track t.id) {
            <li>
              <div class="grow">
                <p class="row">
                  <a class="link" [routerLink]="['/admin/tickets', t.id]">{{ t.title }}</a>
                  <span class="tag" [class]="labels[t.status].tone">{{
                    labels[t.status].label
                  }}</span>
                  @if (service.waits(t) && t.status !== 'open') {
                    <span class="tag tag--wait" i18n>Guest replied</span>
                  }
                </p>
                <p class="small">{{ t.messages.at(-1)?.text }}</p>
                <p class="small muted" i18n>
                  <span class="num">{{ t.code }}</span>, {{ service.guestName(t) }},
                  {{ t.topic | term }}, opened
                  {{ t.openedAt | date: 'd MMM' }}
                </p>
              </div>
              <span class="small muted">{{ service.ownerName(t) ?? texts.nobodyYet }}</span>
            </li>
          } @empty {
            <li class="empty" i18n>Nothing here.</li>
          }
        </ul>
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    noGuestFoundYet: $localize`No guest found yet`,
    nobodyYet: $localize`Nobody yet`,
  };

  /** A guest's mobile number from the address, to start a ticket with. */
  readonly guest = input<string>();

  protected readonly session = inject(SessionService);
  protected readonly service = inject(SupportService);
  protected readonly help = inject(HelpService);
  private readonly store = inject(MockStore);
  private readonly router = inject(Router);

  protected readonly labels = TICKET_LABELS;
  protected readonly writing = signal(false);
  protected readonly who = signal('');
  protected readonly topic = signal(this.help.topics()[0]?.name ?? $localize`Other`);
  protected readonly title = signal('');
  protected readonly text = signal('');

  private readonly lists = computed<Record<Tab, SupportTicket[]>>(() => {
    const active = this.service.active();
    return {
      open: active.filter((t) => t.status === 'open'),
      'in-progress': active.filter((t) => t.status === 'in-progress'),
      mine: active.filter((t) => t.owner === this.session.account()?.email),
      resolved: this.service
        .all()
        .filter((t) => t.status === 'resolved')
        .sort((a, b) => b.openedAt.localeCompare(a.openedAt)),
    };
  });
  protected readonly tab = signal<Tab>('open');
  protected readonly tabs = computed(() =>
    (
      [
        ['open', $localize`Open`],
        ['in-progress', $localize`In progress`],
        ['mine', $localize`Mine`],
        ['resolved', $localize`Resolved`],
      ] as [Tab, string][]
    ).map(([id, label]) => ({ id, label, count: this.lists()[id].length })),
  );
  protected readonly rows = computed(() => this.lists()[this.tab()]);

  /** The guest behind a booking code or a mobile number. */
  protected readonly match = computed(() => {
    const code = this.who().replace(/\s/g, '').toUpperCase();
    const guests = this.store
      .select('guests')()
      .filter((g) => !g.deletedAt);
    const booking = this.store
      .select('bookings')()
      .find((b) => b.code === code);
    const digits = code.replace(/\D/g, '').slice(-10);
    const guest = booking
      ? guests.find((g) => g.id === booking.guestId)
      : digits.length === 10
        ? guests.find((g) => g.phone.replace(/\D/g, '').endsWith(digits))
        : undefined;
    return guest
      ? {
          guestId: guest.id,
          bookingId: booking?.id ?? null,
          text: booking
            ? $localize`${guest.name}:name:, booking ${booking.code}:code:`
            : guest.name,
        }
      : null;
  });

  constructor() {
    // Inputs from the address are set before the first check, so read them once then.
    queueMicrotask(() => {
      if (this.guest() && this.session.can('support')) {
        this.who.set(this.guest()!);
        this.writing.set(true);
      }
    });
  }

  protected create(): void {
    const { guestId, bookingId } = this.match()!;
    const id = this.service.create({
      guestId,
      bookingId,
      topic: this.topic(),
      title: this.title(),
      text: this.text(),
    });
    void this.router.navigate(['/admin/tickets', id]);
  }
}
