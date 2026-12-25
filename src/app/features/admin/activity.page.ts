import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { ActivityType } from '../../core/models';
import { ActivityService } from '../../core/services/activity.service';
import { ActivityListComponent } from './activity-list.component';
import { ACTIVITY_LABELS } from './admin-labels';

@Component({
  selector: 'app-activity-page',
  imports: [ActivityListComponent, MatFormFieldModule, MatInputModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Activity log</h1>
          <p i18n>
            Who signed in and what they changed, newest first. The last 500 entries are kept.
          </p>
        </div>
      </div>
      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="row">
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="!type()"
              (click)="show(null)"
              i18n
            >
              All
            </button>
            @for (t of types; track t) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="type() === t"
                (click)="show(t)"
              >
                {{ labels[t] }}
              </button>
            }
          </div>
          <mat-form-field class="search">
            <mat-label i18n>Search by person or action</mat-label>
            <input
              matInput
              type="search"
              [value]="search()"
              (input)="find($any($event.target).value)"
            />
          </mat-form-field>
        </div>
        <app-activity-list [entries]="rows()" empty="No activity matches." i18n-empty />
        @if (found().length > rows().length) {
          <div class="row" style="padding: 1rem 1.25rem">
            <button type="button" class="btn btn--outline" (click)="limit.set(limit() + 25)" i18n>
              Show more ({{ found().length - rows().length }} left)
            </button>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .search {
      max-width: 22rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityPage {
  private readonly service = inject(ActivityService);
  protected readonly labels = ACTIVITY_LABELS;
  protected readonly types = Object.keys(ACTIVITY_LABELS) as ActivityType[];
  protected readonly type = signal<ActivityType | null>(null);
  protected readonly search = signal('');
  protected readonly limit = signal(25);

  protected readonly found = computed(() => {
    const words = this.search().trim().toLowerCase();
    return this.service
      .all()
      .filter(
        (a) =>
          (!this.type() || a.type === this.type()) &&
          `${a.name} ${a.email} ${a.text}`.toLowerCase().includes(words),
      );
  });
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));

  protected show(type: ActivityType | null): void {
    this.type.set(type);
    this.limit.set(25);
  }

  protected find(text: string): void {
    this.search.set(text);
    this.limit.set(25);
  }
}
