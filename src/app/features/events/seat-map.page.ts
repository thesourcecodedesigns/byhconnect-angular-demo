import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { ALL_IN_SERVICE, allUnits } from '@byh/layout';
import { LayoutEditor } from '@byh/layout/editor';

import { bookedLayout } from '../../core/data/out-of-service';
import type { SeatMap, ViewVersion } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { ServicePanelComponent } from '../../ui/service-panel.component';
import { SeatPricesComponent } from './seat-prices.component';

@Component({
  selector: 'app-seat-map-page',
  imports: [
    DatePipe,
    IconComponent,
    LayoutEditor,
    MatFormFieldModule,
    MatSelectModule,
    RouterLink,
    SeatPricesComponent,
    ServicePanelComponent,
  ],
  template: `
    <div class="page">
      @if (map(); as m) {
        <div class="page-head">
          <div>
            <h1>
              <input
                class="name"
                maxlength="40"
                [attr.aria-label]="service.seated() ? texts.name : texts.seatMapName"
                [value]="m.name"
                (change)="rename(m, $any($event.target))"
              />
            </h1>
            <p>
              @if (!m.versions.length) {
                {{ service.seated() ? texts.publishTheseSeatsTo : texts.publishThisMapTo }}
              } @else if (service.mapChanged(m)) {
                <ng-container i18n
                  >Your draft has changes. Shows already on sale keep the map they were sold
                  with.</ng-container
                >
              } @else {
                <ng-container i18n
                  >Version {{ m.versions[0].number }} is used for new shows.</ng-container
                >
              }
            </p>
          </div>
          <button
            type="button"
            class="btn btn--accent"
            [disabled]="!service.mapChanged(m) || !!problemCount()"
            (click)="publish(m)"
          >
            {{ problemCount() ? texts.fixToPublish(problemCount()) : texts.publish }}
          </button>
        </div>
        @if (listing(); as p) {
          <p class="notice">
            <app-icon name="info" />
            <span i18n
              >Your drawing is saved as you go.
              <a class="link" [routerLink]="['/properties', p, 'listing', 'units']"
                >Back to the listing</a
              ></span
            >
          </p>
        }
        <div class="row" role="group" aria-label="Seat map" i18n-aria-label>
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="tab() === 'map'"
            (click)="tab.set('map')"
          >
            {{
              service.isStadium()
                ? texts.standsAndSeats
                : service.seated()
                  ? texts.seats
                  : texts.seatMap
            }}
          </button>
          @if (service.seated()) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="tab() === 'prices'"
              (click)="tab.set('prices')"
              i18n
            >
              Usual prices
            </button>
          }
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="tab() === 'service'"
            (click)="tab.set('service')"
            i18n
          >
            Out of service
          </button>
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="tab() === 'versions'"
            (click)="tab.set('versions')"
            i18n
          >
            Versions
          </button>
        </div>
        @if (tab() === 'map') {
          <byh-layout-editor
            [category]="service.category()"
            [layout]="m.draft"
            [outOfService]="m.outOfService ?? allIn"
            [extraProblems]="service.mapSpaceProblems(m)"
            (layoutChange)="service.saveMapDraft(m.id, $event!)"
            (outOfServiceChange)="service.setOutOfService(m.id, $event)"
          >
            <span editorStatus class="small muted" i18n
              >Draft saved {{ m.draftSavedAt | date: 'd MMM, h:mm a' }}</span
            >
            @if (service.outOrders(m.id).length; as n) {
              <p class="small" i18n>
                {{ n }} upcoming {{ n === 1 ? texts.orderHas : texts.ordersHave }} a seat that is
                out of service. The “Out of service” tab lists them.
              </p>
            }
            @if (!service.seated()) {
              <mat-form-field>
                <mat-label i18n>Set up in</mat-label>
                <mat-select
                  [value]="m.spaceId"
                  [disabled]="service.mapSpaceFixed(m.id)"
                  (valueChange)="service.setMapSpace(m.id, $event)"
                >
                  @for (s of service.spaces(); track s.unitId) {
                    <mat-option [value]="s.unitId" i18n
                      >{{ s.label }}, up to {{ s.seats }}</mat-option
                    >
                  }
                </mat-select>
              </mat-form-field>
              @if (service.mapSpaceFixed(m.id)) {
                <p class="small" i18n>The space cannot change while tickets are on sale.</p>
              }
            }
          </byh-layout-editor>
        } @else if (tab() === 'prices') {
          <app-seat-prices [mapId]="m.id" />
        } @else if (tab() === 'service') {
          <app-service-panel
            [category]="service.category()"
            [layout]="booked(m)"
            [outOfService]="m.outOfService"
            [affected]="service.outOrders(m.id)"
            (changed)="service.setOutOfService(m.id, $event)"
          />
        } @else {
          <section class="panel panel--flush">
            <h2 i18n>Published versions</h2>
            <ul class="list">
              @for (v of m.versions; track v.number; let first = $first) {
                <li>
                  <div class="grow">
                    <strong i18n>Version {{ v.number }}</strong>
                    <p class="small muted" i18n>
                      {{ v.publishedAt | date: 'd MMM y, h:mm a' }} by {{ v.publishedBy }}.
                      {{ seats(v) }} seats.
                    </p>
                  </div>
                  @if (first) {
                    <span class="tag tag--good" i18n>Used for new shows</span>
                  }
                  <button
                    type="button"
                    class="btn btn--outline btn--sm"
                    (click)="restore(m, v)"
                    i18n
                  >
                    Copy to draft
                  </button>
                </li>
              } @empty {
                <li class="muted" i18n>Nothing published yet.</li>
              }
            </ul>
          </section>
        }
      } @else {
        <p class="empty" i18n>This seat map is not part of the property that is open now.</p>
      }
    </div>
  `,
  styles: `
    .page-head > div {
      flex: 1 1 18rem;
    }
    .name {
      width: 100%;
      margin-left: -0.5rem;
      padding: 0 0.5rem;
      border: 1px solid transparent;
      border-radius: var(--byh-radius-sm);
      background: none;
      color: inherit;
      font: inherit;
      letter-spacing: inherit;
      text-overflow: ellipsis;
    }
    .name:hover,
    .name:focus {
      border-color: var(--byh-border-control);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatMapPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    name: $localize`Name`,
    seatMapName: $localize`Seat map name`,
    publishTheseSeatsTo: $localize`Publish these seats to sell tickets for them.`,
    publishThisMapTo: $localize`Publish this map to sell tickets with it.`,
    fixToPublish: (problemCount: unknown) =>
      $localize`Fix ${problemCount}:problemCount: to publish`,
    publish: $localize`Publish`,
    standsAndSeats: $localize`Stands and seats`,
    seats: $localize`Seats`,
    seatMap: $localize`Seat map`,
    orderHas: $localize`order has`,
    ordersHave: $localize`orders have`,
  };

  readonly id = input.required<string>();

  protected readonly service = inject(EventsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  /** The listing being written, when the partner came here from its steps. */
  protected readonly listing = computed(() => {
    const p = this.session.property();
    return p && this.service.seated() && ['draft', 'changes-requested'].includes(p.status)
      ? p.id
      : null;
  });
  protected readonly allIn = ALL_IN_SERVICE;
  protected readonly booked = bookedLayout;
  protected readonly map = computed(() => this.service.map(this.id()));
  protected readonly tab = signal<'map' | 'prices' | 'service' | 'versions'>('map');
  protected readonly problemCount = computed(() => {
    const map = this.map();
    return map ? this.service.mapProblems(map).length : 0;
  });

  protected rename(map: SeatMap, field: HTMLInputElement): void {
    const name = field.value.trim();
    if (name) this.service.renameMap(map.id, name);
    else field.value = map.name;
  }

  protected publish(map: SeatMap): void {
    const n = this.service.publishMap(map.id);
    this.toast.show($localize`Version ${n}:count: published. Shows you put on sale now use it.`);
  }

  protected seats(v: ViewVersion): number {
    return allUnits(v.layout).length;
  }

  protected async restore(map: SeatMap, v: ViewVersion): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Copy version ${v.number}:number: into the draft?`,
      body: $localize`Your current draft is replaced. Nothing changes for guests until you publish.`,
      action: $localize`Replace draft`,
    });
    if (!ok) return;
    this.service.saveMapDraft(map.id, structuredClone(v.layout));
    this.tab.set('map');
    this.toast.show($localize`Version ${v.number}:number: is now your draft`);
  }
}
