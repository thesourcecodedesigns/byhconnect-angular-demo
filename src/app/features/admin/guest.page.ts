import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { countOf } from '../../core/data/app-settings';
import type { Guest } from '../../core/models';
import { BLOCK_REASONS, GuestsService } from '../../core/services/guests.service';
import { PrivacyService } from '../../core/services/privacy.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { SupportService, TICKET_LABELS } from '../../core/services/support.service';
import { ToastService } from '../../core/services/toast.service';
import { today } from '../../core/dates';
import { BookingWhenPipe } from '../../ui/booking-text';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { GuestTokensComponent } from './guest-tokens.component';

const OPEN = ['awaiting', 'awaiting-payment', 'confirmed', 'checked-in'];

@Component({
  selector: 'app-guest-page',
  imports: [
    BookingWhenPipe,
    DatePipe,
    GuestTokensComponent,
    IconComponent,
    InrPipe,
    RouterLink,
    StatusTagComponent,
  ],
  template: `
    @if (row(); as r) {
      <div class="page">
        <div class="page-head">
          <div>
            <h1>{{ r.guest.name }}</h1>
            <p>Joined {{ r.guest.joinedAt | date: 'd MMMM y' }}</p>
          </div>
          <span
            class="tag"
            [class]="r.guest.deletedAt ? '' : r.guest.blocked ? 'tag--bad' : 'tag--good'"
            >{{ r.guest.deletedAt ? 'Deleted' : r.guest.blocked ? 'Blocked' : 'Active' }}</span
          >
        </div>

        @if (r.guest.deletion && !r.guest.deletedAt) {
          <p class="notice notice--wait">
            <app-icon name="trash-2" />
            <span
              >Asked to delete this account on {{ r.guest.deletion.askedAt | date: 'd MMM y' }}.
              <a class="link" routerLink="/admin/account-requests">Open account requests</a></span
            >
          </p>
        }
        @if (r.guest.blocked; as b) {
          <p class="notice notice--bad">
            <app-icon name="ban" />
            <span
              >Blocked by {{ b.by }} on {{ b.at | date: 'd MMM y' }}: {{ b.reason }}. This guest
              cannot make new bookings or write reviews.
              @if (open()) {
                {{ openText() }} Cancel any that should not go ahead.
              }
            </span>
          </p>
        } @else if (r.signs.length) {
          <p class="notice notice--wait">
            <app-icon name="flag" /><span>Worth a look: {{ r.signs.join(', ') }}.</span>
          </p>
        }

        <div class="cols-main">
          <div class="stack" style="gap: 1.5rem">
            <section class="panel panel--flush">
              <h2>Bookings</h2>
              <ul class="list">
                @for (b of shown(); track b.id) {
                  <li>
                    <div class="grow">
                      @if (session.can('bookings', 'see')) {
                        <a class="link" [routerLink]="['/admin/bookings', b.id]">{{
                          place(b.propertyId)
                        }}</a>
                      } @else {
                        <strong>{{ place(b.propertyId) }}</strong>
                      }
                      <p class="small muted">{{ b | bookingWhen }}</p>
                    </div>
                    <app-status-tag [status]="b.status" [kind]="b.kind" viewer="platform" />
                  </li>
                } @empty {
                  <li class="empty">No bookings yet.</li>
                }
              </ul>
              @if (r.bookings.length > shown().length) {
                <div class="row" style="padding: 0 1.25rem 1rem">
                  <button type="button" class="btn btn--outline btn--sm" (click)="all.set(true)">
                    Show all {{ r.bookings.length }}
                  </button>
                </div>
              }
            </section>

            <section class="panel panel--flush">
              <h2>Reviews</h2>
              <ul class="list">
                @for (v of r.reviews; track v.id) {
                  <li>
                    <div class="grow">
                      <strong>{{ place(v.propertyId) }}, {{ v.rating }} out of 5</strong>
                      <p>{{ v.text }}</p>
                      <p class="small muted">{{ v.date | date: 'd MMM y' }}</p>
                    </div>
                    @if (v.hidden) {
                      <span class="tag tag--bad">Hidden</span>
                    } @else if (v.report && !v.report.keptAt) {
                      <span class="tag tag--wait">Reported</span>
                    }
                  </li>
                } @empty {
                  <li class="empty">No reviews yet.</li>
                }
              </ul>
              @if (r.reviews.length && session.can('reviews', 'see')) {
                <p style="padding: 0 1.25rem 1rem">
                  <a
                    class="link small"
                    routerLink="/admin/reviews"
                    [queryParams]="{ search: r.guest.name }"
                    >Open these in Guest reviews</a
                  >
                </p>
              }
            </section>

            @if (r.complaints.length) {
              <section class="panel panel--flush">
                <h2>Complaints from vendors</h2>
                <ul class="list">
                  @for (d of r.complaints; track d.id) {
                    <li>
                      <div class="grow">
                        @if (session.can('disputes', 'see')) {
                          <a class="link" [routerLink]="['/admin/disputes', d.id]"
                            >{{ d.code }}, {{ d.topic }}</a
                          >
                        } @else {
                          <strong>{{ d.code }}, {{ d.topic }}</strong>
                        }
                        <p class="small">{{ d.text }}</p>
                        <p class="small muted">{{ place(d.propertyId) }}</p>
                      </div>
                    </li>
                  }
                </ul>
              </section>
            }
          </div>

          <div class="stack" style="gap: 1.5rem">
            @if (session.can('guests') && !r.guest.deletedAt) {
              <section class="panel">
                <h2>Account</h2>
                @if (r.guest.blocked) {
                  <button type="button" class="btn" (click)="unblock(r.guest)">
                    Unblock guest
                  </button>
                } @else {
                  <button type="button" class="btn btn--danger" (click)="block(r.guest)">
                    Block guest
                  </button>
                  <p class="small muted">
                    Stops new bookings and reviews. Bookings already made still stand.
                  </p>
                }
                @if (!r.guest.deletion) {
                  <button type="button" class="btn btn--text" (click)="askDeletion(r.guest)">
                    Record a request to delete
                  </button>
                }
              </section>
            }
            @if (!r.guest.deletedAt && session.can('tokens', 'see')) {
              <app-guest-tokens [guestId]="r.guest.id" />
            }
            @if (!r.guest.deletedAt && session.can('support', 'see')) {
              <section class="panel">
                <h2>Support tickets</h2>
                @for (t of tickets(); track t.id) {
                  <p>
                    <a class="link" [routerLink]="['/admin/tickets', t.id]">{{ t.title }}</a>
                    <span class="small muted">, {{ labels[t.status].label.toLowerCase() }}</span>
                  </p>
                } @empty {
                  <p class="muted">None.</p>
                }
                @if (session.can('support')) {
                  <a
                    class="btn btn--outline btn--sm"
                    routerLink="/admin/tickets"
                    [queryParams]="{ guest: r.guest.phone }"
                    >New ticket</a
                  >
                }
              </section>
            }
            <section class="panel">
              <h2>Details</h2>
              <dl class="facts">
                <dt>Mobile</dt>
                <dd class="num">{{ r.guest.phone || 'Deleted' }}</dd>
                <dt>Email</dt>
                <dd>{{ r.guest.email || 'Deleted' }}</dd>
                <dt>City</dt>
                <dd>{{ r.guest.city || 'Deleted' }}</dd>
                <dt>Bookings</dt>
                <dd class="num">{{ r.bookings.length }}</dd>
                <dt>No-shows</dt>
                <dd class="num">{{ r.noShows }}</dd>
                <dt>Paid in the app</dt>
                <dd class="num">{{ r.spent | inr }}</dd>
              </dl>
            </section>
          </div>
        </div>
      </div>
    } @else {
      <div class="page">
        <h1>Guest not found</h1>
        <p><a class="link" routerLink="/admin/guests">All guests</a></p>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestPage {
  readonly id = input.required<string>();

  protected readonly session = inject(SessionService);
  private readonly service = inject(GuestsService);
  private readonly support = inject(SupportService);
  private readonly privacy = inject(PrivacyService);
  private readonly properties = inject(PropertiesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly all = signal(false);
  protected readonly row = computed(() => this.service.byId(this.id()));
  protected readonly shown = computed(() =>
    this.row()!.bookings.slice(0, this.all() ? undefined : 8),
  );
  protected readonly open = computed(
    () => this.row()!.bookings.filter((b) => OPEN.includes(b.status) && b.end >= today()).length,
  );
  protected readonly openText = computed(
    () =>
      `${countOf(this.open(), 'open booking')} still ${this.open() === 1 ? 'stands' : 'stand'}.`,
  );

  protected place(propertyId: string): string {
    return this.properties.byId(propertyId)?.name ?? 'A property';
  }

  protected async block(g: Guest): Promise<void> {
    const reason = await this.confirm.ask({
      title: `Block ${g.name}?`,
      body: `They cannot make new bookings or write reviews until you unblock them. ${this.open() ? this.openText() : 'They have no open bookings.'}`,
      action: 'Block guest',
      danger: true,
      reasons: BLOCK_REASONS,
    });
    if (!reason) return;
    this.service.block(g.id, reason);
    this.toast.show(`${g.name} is blocked`);
  }

  protected readonly labels = TICKET_LABELS;
  protected readonly tickets = computed(() => this.support.ofGuest(this.id()));

  protected async askDeletion(g: Guest): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Did ${g.name} ask to delete their account?`,
      body: 'This only records the request. You delete the account under Account requests.',
      action: 'Record request',
    });
    if (!ok) return;
    this.privacy.ask(g.id);
    this.toast.show('Recorded. See it under Account requests.');
  }

  protected unblock(g: Guest): void {
    this.service.unblock(g.id);
    this.toast.show(`${g.name} can book again`);
  }
}
