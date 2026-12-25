import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { allUnits } from '../../core/data/layout-checks';
import type { SeatMap, ViewVersion } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { SeatMapEditorComponent } from './seat-map-editor.component';

@Component({
  selector: 'app-seat-map-page',
  imports: [DatePipe, IconComponent, RouterLink, SeatMapEditorComponent],
  template: `
    <div class="page">
      <a class="btn btn--text back" routerLink="/events"><app-icon name="arrow-left" />Events</a>
      @if (map(); as m) {
        <div class="page-head">
          <div>
            <h1>
              <input
                class="name"
                maxlength="40"
                aria-label="Seat map name"
                [value]="m.name"
                (change)="rename(m, $any($event.target))"
              />
            </h1>
            <p>
              @if (!m.versions.length) {
                Publish this map to sell tickets with it.
              } @else if (service.mapChanged(m)) {
                Your draft has changes. Shows already on sale keep the map they were sold with.
              } @else {
                Version {{ m.versions[0].number }} is used for new shows.
              }
            </p>
          </div>
          <button
            type="button"
            class="btn btn--accent"
            [disabled]="!service.mapChanged(m) || !!problemCount()"
            (click)="publish(m)"
          >
            {{ problemCount() ? 'Fix ' + problemCount() + ' to publish' : 'Publish' }}
          </button>
        </div>
        <div class="row" role="group" aria-label="Seat map">
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="tab() === 'map'"
            (click)="tab.set('map')"
          >
            Seat map
          </button>
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="tab() === 'versions'"
            (click)="tab.set('versions')"
          >
            Versions
          </button>
        </div>
        @if (tab() === 'map') {
          <app-seat-map-editor [map]="m" />
        } @else {
          <section class="panel panel--flush">
            <h2>Published versions</h2>
            <ul class="list">
              @for (v of m.versions; track v.number; let first = $first) {
                <li>
                  <div class="grow">
                    <strong>Version {{ v.number }}</strong>
                    <p class="small muted">
                      {{ v.publishedAt | date: 'd MMM y, h:mm a' }} by {{ v.publishedBy }}.
                      {{ seats(v) }} seats.
                    </p>
                  </div>
                  @if (first) {
                    <span class="tag tag--good">Used for new shows</span>
                  }
                  <button type="button" class="btn btn--outline btn--sm" (click)="restore(m, v)">
                    Copy to draft
                  </button>
                </li>
              } @empty {
                <li class="muted">Nothing published yet.</li>
              }
            </ul>
          </section>
        }
      } @else {
        <p class="empty">This seat map is not part of the property that is open now.</p>
      }
    </div>
  `,
  styles: `
    .back {
      justify-self: start;
    }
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
  readonly id = input.required<string>();

  protected readonly service = inject(EventsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly editor = viewChild(SeatMapEditorComponent);

  protected readonly map = computed(() => this.service.map(this.id()));
  protected readonly tab = signal<'map' | 'versions'>('map');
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
    this.toast.show(`Version ${n} published. Shows you put on sale now use it.`);
  }

  protected seats(v: ViewVersion): number {
    return allUnits(v.layout).length;
  }

  protected async restore(map: SeatMap, v: ViewVersion): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Copy version ${v.number} into the draft?`,
      body: 'Your current draft is replaced. Nothing changes for guests until you publish.',
      action: 'Replace draft',
    });
    if (!ok) return;
    this.service.saveMapDraft(map.id, structuredClone(v.layout));
    this.editor()?.resetHistory();
    this.tab.set('map');
    this.toast.show(`Version ${v.number} is now your draft`);
  }
}
