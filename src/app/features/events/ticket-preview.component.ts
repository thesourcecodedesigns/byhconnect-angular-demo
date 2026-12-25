import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { outOfServiceIds, standName, standsOf } from '@byh/layout';
import { LayoutViewer } from '@byh/layout/viewer';

import { pickTogether } from '../../core/data/event-rules';
import { MAX_DRINKS, pickDrinks } from '../../core/data/drinks';
import type { UnitStatus, VenueEvent } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { DEMO_GUEST } from '../../core/data/oversight-seed';
import { TokensService } from '../../core/services/tokens.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';
import { PriceBreakdownComponent } from '../../ui/price-breakdown.component';
import { InrPipe } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';
import { TermPipe } from '../../ui/term.pipe';

/** The guest's seat picker at phone size, and then the drinks to order with the tickets. */
@Component({
  selector: 'app-ticket-preview',
  imports: [
    TermPipe,
    ClockPipe,
    DatePipe,
    IconComponent,
    InrPipe,
    LayoutViewer,
    MatDialogModule,
    PriceBreakdownComponent,
  ],
  template: `
    @let s = show();
    <div class="phone">
      <header>
        <h2>{{ data.event.title }}</h2>
        <p class="wide small">
          <ng-container i18n
            >{{ s.date | date: 'EEE, d MMM' }} at {{ s.time | clock }}</ng-container
          >
          @if (s.seatMapId) {
            <ng-container i18n
              >in {{ screen() }}. {{ s.language | term }}, {{ s.format }}</ng-container
            >
          }
        </p>
        <p class="wide small">
          {{ data.event.performer }}
          @if (data.event.tags.length) {
            <span class="muted">{{ data.event.tags.join(', ') }}</span>
          }
        </p>
        @if (data.event.organiserPhone) {
          <a class="wide small link" [href]="'tel:' + data.event.organiserPhone" i18n
            >Call the organiser, {{ data.event.organiserPhone }}</a
          >
        }
      </header>
      @if (step() === 'seats') {
        @if (together) {
          <div class="row" role="group" aria-label="How many seats?" i18n-aria-label>
            <span class="small" i18n>How many seats?</span>
            @for (n of counts; track n) {
              <button
                type="button"
                class="count num"
                [attr.aria-pressed]="n === count()"
                [attr.aria-label]="n + (n === 1 ? texts.seat : texts.seats)"
                (click)="setCount(n)"
              >
                {{ n }}
              </button>
            }
          </div>
        }
        @if (stands().length && opened(); as o) {
          <div class="row stand-bar">
            <button type="button" class="btn btn--outline btn--sm" (click)="levelId.set('')" i18n>
              <app-icon name="arrow-left" [size]="14" />All stands
            </button>
            <strong class="small">{{ o.name }}</strong>
            <span class="small muted" i18n>{{ o.free }} seats left</span>
          </div>
        } @else if (!stands().length && layout().floors.length > 1) {
          <div class="row">
            @for (f of layout().floors; track f.id) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="f.id === floor().id"
                (click)="levelId.set(f.id)"
              >
                {{ f.label }}
              </button>
            }
          </div>
        }
        <div class="row small">
          @for (t of prices(); track t.id) {
            <span class="row key">
              <span class="dot" [attr.data-tier]="tierIndex(t.id)"></span>{{ t.label }}
              {{ t.price ? (t.price | inr) : texts.notSet }}
            </span>
          }
        </div>
        <div class="plan">
          <byh-layout-viewer
            [category]="service.category()"
            [config]="{ pitch: data.event.category === 'Cricket' ? 'cricket' : 'field' }"
            [layout]="layout()"
            [floorId]="levelId()"
            [statuses]="statuses()"
            [outOfService]="out()"
            (floorIdChange)="openStand($event)"
            (pick)="toggle($event)"
          />
        </div>
      } @else {
        <div class="plan stack">
          <h3 i18n>Add drinks</h3>
          <p class="small" i18n>
            Skip the bar queue. Show your ticket’s QR code at the drinks counter and collect your
            order any time during the show.
          </p>
          <ul class="drinks">
            @for (d of menu(); track d.id) {
              <li>
                <div>
                  <strong>{{ d.name }}</strong>
                  @if (d.alcoholic) {
                    <span class="tag tag--wait" i18n>Alcoholic</span>
                  }
                  <p class="small muted">{{ d.description }}</p>
                  <p class="small num">{{ d.price | inr }}</p>
                </div>
                <button
                  type="button"
                  class="count"
                  [attr.aria-label]="texts.oneLess(d.name)"
                  [disabled]="!order()[d.id]"
                  (click)="add(d.id, -1)"
                >
                  <app-icon name="minus" [size]="14" />
                </button>
                <span class="num" aria-live="polite">{{ order()[d.id] ?? 0 }}</span>
                <button
                  type="button"
                  class="count"
                  [attr.aria-label]="texts.oneMore(d.name)"
                  [disabled]="(order()[d.id] ?? 0) >= maxDrinks"
                  (click)="add(d.id, 1)"
                >
                  <app-icon name="plus" [size]="14" />
                </button>
              </li>
            }
          </ul>
          <p class="small muted" i18n>Prices include taxes.</p>
        </div>
      }
      <footer aria-live="polite">
        @if (picked().length) {
          <p class="small">{{ seatsText() }}</p>
          <app-price-breakdown
            class="small"
            kind="ticket"
            [parts]="quote().parts"
            [drinks]="quoteDrinks()"
            [detail]="picked().length + (picked().length === 1 ? texts.seat : texts.seats)"
          />
          @if (tokens()) {
            <label class="tokens small"
              ><input
                type="checkbox"
                [checked]="useTokens()"
                (change)="useTokens.set($any($event.target).checked)"
              />
              <ng-container i18n>Use {{ tokens() }} tokens</ng-container></label
            >
          }
        } @else {
          <p>
            {{
              stands().length && !opened()
                ? texts.tapAStandTo
                : together
                  ? texts.tapASeatThe
                  : texts.chooseUpToSeats(max)
            }}
          </p>
        }
      </footer>
    </div>
    <mat-dialog-actions align="end">
      @if (step() === 'drinks') {
        <button type="button" class="btn btn--text" (click)="step.set('seats')" i18n>
          Change seats
        </button>
      }
      @if (step() === 'seats' && menu().length) {
        <button
          type="button"
          class="btn"
          [disabled]="!picked().length || (together && picked().length < count())"
          (click)="step.set('drinks')"
          i18n
        >
          Continue
        </button>
      } @else if (s.status === 'on-sale') {
        <button
          type="button"
          class="btn"
          [disabled]="!picked().length || (together && picked().length < count())"
          (click)="buy()"
          i18n
        >
          Demo: buy as a guest
        </button>
      }
      <button type="button" class="btn btn--outline" mat-dialog-close i18n>Close preview</button>
    </mat-dialog-actions>
  `,
  styleUrls: ['../spaces/guest-phone.scss', './tier-dot.scss'],
  styles: `
    .tokens {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 2.75rem;
    }
    .tokens input {
      width: 1.25rem;
      min-height: 1.25rem;
    }
    .key {
      gap: 0.375rem;
    }
    .stand-bar {
      gap: 0.5rem;
    }
    .count {
      width: 1.75rem;
      height: 1.75rem;
      padding: 0;
      border: 1px solid var(--byh-border-control);
      border-radius: 50%;
      background: var(--byh-bg-surface);
      color: inherit;
      font: inherit;
      font-size: var(--byh-text-sm);
      cursor: pointer;
    }
    .count[aria-pressed='true'] {
      border-color: var(--byh-bg-dark);
      background: var(--byh-bg-dark);
      color: var(--byh-text-inverse);
    }
    .count:disabled {
      opacity: 0.4;
      cursor: default;
    }
    .drinks li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 0;
      border-top: 1px solid var(--byh-border-subtle);
    }
    .drinks .tag {
      margin-left: 0.375rem;
    }
    .drinks div {
      flex: 1;
      min-width: 0;
    }
    .drinks .count {
      display: grid;
      place-items: center;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketPreviewComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    seat: $localize` seat`,
    seats: $localize` seats`,
    notSet: $localize`not set`,
    oneLess: (name: unknown) => $localize`One less ${name}:name:`,
    oneMore: (name: unknown) => $localize`One more ${name}:name:`,
    tapAStandTo: $localize`Tap a stand to see its seats.`,
    tapASeatThe: $localize`Tap a seat. The ones next to it are chosen with it.`,
    chooseUpToSeats: (max: unknown) => $localize`Choose up to ${max}:max: seats`,
  };

  protected readonly data = inject<{ event: VenueEvent; showId: string }>(MAT_DIALOG_DATA);
  protected readonly service = inject(EventsService);
  private readonly wallet = inject(TokensService);
  private readonly toast = inject(ToastService);

  protected readonly max = this.service.maxTickets();
  /** Cinemas, seminar halls and stadiums ask how many seats first, then choose them side by side. */
  protected readonly together = this.service.seated();
  protected readonly counts = Array.from({ length: this.max }, (_, i) => i + 1);
  protected readonly count = signal(2);
  protected readonly screen = computed(() => this.service.mapOf(this.show()).name);
  protected readonly show = computed(() => this.service.show(this.data.showId)!);
  protected readonly layout = computed(() => this.service.layoutOf(this.show()));
  protected readonly sales = computed(() => this.service.sales(this.show()));
  protected readonly levelId = signal('');
  protected readonly floor = computed(
    () => this.layout().floors.find((f) => f.id === this.levelId()) ?? this.layout().floors[0],
  );

  private readonly chosen = signal<string[]>([]);
  protected readonly out = computed(() => this.service.outOfService(this.show()));
  /** Guests see a seat that is held back as sold, and one that is broken as out of service. */
  private readonly taken = computed<Record<string, UnitStatus>>(() => ({
    ...Object.fromEntries(
      Object.keys(this.service.statuses(this.show())).map((id) => [id, 'booked' as const]),
    ),
    ...Object.fromEntries(
      [...outOfServiceIds(this.layout(), this.out())].map((id) => [id, 'closed' as const]),
    ),
  }));
  /** At a stadium, guests choose a stand before its seats. */
  protected readonly stands = computed(() => standsOf(this.layout(), this.taken(), this.out()));
  protected readonly opened = computed(() => {
    const stand = this.stands().find((s) => s.id === this.levelId());
    return stand ? { ...stand, name: standName(this.floor()) } : null;
  });

  /** The prices on the plan shown now: all of them, or the ones in the open stand. */
  protected readonly prices = computed(() => {
    if (!this.opened()) return this.sales().tiers;
    const used = new Set(this.floor().units.map((u) => u.sectionId));
    return this.sales().tiers.filter((t) => used.has(t.id));
  });

  protected openStand(id: string): void {
    const stand = this.stands().find((s) => s.id === id)!;
    if (stand.free) this.levelId.set(id);
    else this.toast.show($localize`${stand.label}:label: is full. Choose another stand.`);
  }

  /** Seats that somebody else takes drop out by themselves. */
  protected readonly picked = computed(() => this.chosen().filter((id) => !this.taken()[id]));
  protected readonly statuses = computed<Record<string, UnitStatus>>(() => ({
    ...this.taken(),
    ...Object.fromEntries(this.picked().map((id) => [id, 'selected' as const])),
  }));
  protected readonly step = signal<'seats' | 'drinks'>('seats');
  protected readonly menu = this.service.menu;
  protected readonly maxDrinks = MAX_DRINKS;
  /** How many of each drink, by ID. */
  protected readonly order = signal<Record<string, number>>({});
  /** What the demo guest can use on this order. */
  protected readonly tokens = computed(() => this.wallet.usable(DEMO_GUEST.id));
  protected readonly useTokens = signal(false);
  private readonly spend = computed(() => (this.useTokens() ? this.tokens() : 0));
  protected readonly quote = computed(() =>
    this.service.quote(this.show(), this.picked(), this.order(), this.spend()),
  );
  protected readonly quoteDrinks = computed(() => {
    const order = pickDrinks(this.menu(), this.order());
    return 'drinks' in order ? order.drinks : [];
  });
  protected readonly seatsText = computed(() => this.service.seatsText(this.show(), this.picked()));

  protected tierIndex(id: string): number {
    return this.layout().floors[0].sections.findIndex((s) => s.id === id);
  }

  protected add(id: string, n: number): void {
    this.order.update((o) => ({ ...o, [id]: (o[id] ?? 0) + n }));
  }

  protected setCount(n: number): void {
    this.count.set(n);
    this.chosen.set(this.picked().slice(0, n));
  }

  protected toggle(id: string | null): void {
    if (!id) return;
    const now = this.picked();
    if (this.together) {
      const taken = new Set(Object.keys(this.taken()));
      this.chosen.set(pickTogether(this.layout(), taken, now, id, this.count()));
      return;
    }
    if (now.includes(id)) this.chosen.set(now.filter((x) => x !== id));
    else if (now.length < this.max) this.chosen.set([...now, id]);
    else this.toast.show($localize`One booking takes up to ${this.max}:max: seats`);
  }

  protected buy(): void {
    const seats = this.seatsText();
    const result = this.service.buy(
      this.data.showId,
      this.picked(),
      undefined,
      this.order(),
      this.spend(),
    );
    if ('problem' in result) {
      this.toast.show(result.problem);
      return;
    }
    this.order.set({});
    this.step.set('seats');
    this.toast.show($localize`${seats}:seats: sold. See it under Bookings.`);
  }
}
