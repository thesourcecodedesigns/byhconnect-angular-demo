import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { REFUND_DAYS, REFUND_TEXT, isLate, needsHelp } from '../../../core/data/refund-steps';
import { today } from '../../../core/dates';
import type { RefundTrack } from '../../../core/models';
import { AdminBookingsService } from '../../../core/services/admin-bookings.service';
import { RefundTracksService } from '../../../core/services/refund-tracks.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { InrPipe } from '../../../ui/inr.pipe';
import { REFUND_TONES } from '../../../ui/refund-track.component';

type Tab = 'check' | 'moving' | 'reached';

const REFUSALS = ['Account closed', 'Card expired', 'UPI ID no longer works'];

/** Every refund, until the guest has the money. */
@Component({
  selector: 'app-refund-tracks',
  imports: [DatePipe, InrPipe, RouterLink],
  template: `
    <section class="panel panel--flush">
      <div class="panel-head">
        <p class="small muted">
          Banks take 5 to {{ days }} working days. A refund needs attention when the bank refuses it
          or has had it for longer.
        </p>
        <div class="row" role="group" aria-label="Show">
          @for (t of tabs(); track t.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="tab() === t.id"
              (click)="show(t.id)"
            >
              {{ t.label }} <span class="num">{{ t.count }}</span>
            </button>
          }
        </div>
      </div>
      <table class="table table--cards">
        <thead>
          <tr>
            <th scope="col">Booking</th>
            <th scope="col">Started</th>
            <th scope="col">Where it is</th>
            <th scope="col" class="end">Amount</th>
            @if (canChange()) {
              <th scope="col"><span class="sr-only">Actions</span></th>
            }
          </tr>
        </thead>
        <tbody>
          @for (x of rows(); track x.r.id) {
            <tr>
              <td>
                @if (session.can('bookings', 'see')) {
                  <a class="link" [routerLink]="['/admin/bookings', x.booking.id]">{{
                    x.booking.guestName
                  }}</a>
                } @else {
                  {{ x.booking.guestName }}
                }
                <div class="small muted num">{{ x.booking.code }}, {{ x.property.name }}</div>
              </td>
              <td class="num">
                {{ x.r.startedAt | date: 'd MMM y' }}
                <div class="small muted">{{ x.r.why }}</div>
              </td>
              <td>
                <span class="tag" [class]="late(x.r) ? 'tag--wait' : tones[x.r.stage]">{{
                  late(x.r) ? 'Late at the bank' : text[x.r.stage]
                }}</span>
                <div class="small muted">
                  {{ x.r.steps.at(-1)?.text }}, {{ x.r.steps.at(-1)?.at | date: 'd MMM' }}
                </div>
              </td>
              <td class="end num strong">{{ x.r.amount | inr }}</td>
              @if (canChange()) {
                <td class="end">
                  @switch (x.r.stage) {
                    @case ('failed') {
                      <button type="button" class="btn btn--sm" (click)="retry(x.r)">
                        Send again<span class="sr-only">, booking {{ x.booking.code }}</span>
                      </button>
                    }
                    @case ('started') {
                      <button type="button" class="link small" (click)="send(x.r)">
                        Demo: send to the bank
                      </button>
                    }
                    @case ('sent') {
                      <button type="button" class="link small" (click)="arrive(x.r)">
                        Demo: the guest has it
                      </button>
                      <button type="button" class="link small" (click)="refuse(x.r)">
                        Demo: the bank refuses
                      </button>
                    }
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
      @if (!rows().length) {
        <p class="empty">
          {{ tab() === 'check' ? 'No refund needs attention.' : 'Nothing here.' }}
        </p>
      }
      @if (list().length > rows().length) {
        <div class="row" style="padding: 1rem 1.25rem">
          <button type="button" class="btn btn--outline" (click)="limit.set(limit() + 25)">
            Show more ({{ list().length - rows().length }} left)
          </button>
        </div>
      }
    </section>
  `,
  styles: `
    td .link {
      display: block;
      margin-left: auto;
    }
    td:first-child .link {
      display: inline;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefundTracksComponent {
  protected readonly session = inject(SessionService);
  private readonly service = inject(RefundTracksService);
  private readonly bookings = inject(AdminBookingsService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly days = REFUND_DAYS;
  protected readonly text = REFUND_TEXT;
  protected readonly tones = REFUND_TONES;
  protected readonly late = (r: RefundTrack) => isLate(r, today());
  protected readonly canChange = computed(() => this.session.can('payments'));
  protected readonly limit = signal(25);
  protected readonly tab = signal<Tab>(this.service.toCheck().length ? 'check' : 'moving');

  private readonly lists = computed<Record<Tab, RefundTrack[]>>(() => ({
    check: this.service.toCheck(),
    moving: this.service.all().filter((r) => r.stage !== 'reached' && !needsHelp(r, today())),
    reached: this.service.all().filter((r) => r.stage === 'reached'),
  }));
  protected readonly tabs = computed(() =>
    (
      [
        ['check', 'Needs attention'],
        ['moving', 'On the way'],
        ['reached', 'Reached the guest'],
      ] as [Tab, string][]
    ).map(([id, label]) => ({ id, label, count: this.lists()[id].length })),
  );
  protected readonly list = computed(() => this.lists()[this.tab()]);
  protected readonly rows = computed(() =>
    this.list()
      .slice(0, this.limit())
      .flatMap((r) => {
        const row = this.bookings.byId(r.bookingId);
        return row ? [{ r, ...row }] : [];
      }),
  );

  protected show(tab: Tab): void {
    this.tab.set(tab);
    this.limit.set(25);
  }

  protected send(r: RefundTrack): void {
    this.service.send(r.id);
    this.toast.show('Sent to the bank');
  }

  protected arrive(r: RefundTrack): void {
    this.service.arrive(r.id);
    this.toast.show('The guest has the money');
  }

  protected refuse(r: RefundTrack): void {
    this.service.refuse(r.id, REFUSALS[r.amount % REFUSALS.length].toLowerCase());
    this.toast.show('Refused. See it under “Needs attention”.');
  }

  protected async retry(r: RefundTrack): Promise<void> {
    const same = `${r.method}, the same way`;
    const reasons = r.method === 'Bank transfer' ? ['Bank transfer'] : ['Bank transfer', same];
    const way = await this.confirm.ask({
      title: 'Send this refund again?',
      body: 'For a bank transfer, ask the guest for their account details first. The demo does not move money.',
      action: 'Send again',
      reasonLabel: 'How to send it',
      reasons,
    });
    if (!way) return;
    this.service.retry(r.id, way === same ? r.method : 'Bank transfer');
    this.toast.show('Sent again');
  }
}
