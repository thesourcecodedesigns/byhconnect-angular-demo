import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import { showState } from '../../../core/data/homepage';
import { addDays, today } from '../../../core/dates';
import type { FeaturedListing } from '../../../core/models';
import { HomepageService } from '../../../core/services/homepage.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';
import { OrderButtonsComponent } from './order-buttons.component';
import { ScheduleFieldsComponent } from './schedule-fields.component';
import { SHOW_LABELS, datesText } from './show-labels';
import { TermPipe } from '../../../ui/term.pipe';

const start = (): Omit<FeaturedListing, 'id'> => ({
  propertyId: '',
  from: today(),
  to: addDays(today(), 30),
});

@Component({
  selector: 'app-featured-settings',
  imports: [
    TermPipe,
    IconComponent,
    MatFormFieldModule,
    MatSelectModule,
    OrderButtonsComponent,
    ScheduleFieldsComponent,
  ],
  template: `
    @if (canChange()) {
      <form class="panel" (submit)="$event.preventDefault(); add()">
        <h2 i18n>Feature a listing</h2>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Live listing</mat-label>
            <mat-select
              [value]="draft().propertyId"
              (valueChange)="patch({ propertyId: $event ?? '' })"
            >
              @for (p of choices(); track p.id) {
                <mat-option [value]="p.id">{{ p.name }}, {{ p.location.city }}</mat-option>
              } @empty {
                <mat-option disabled i18n>Every live listing is featured</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <app-schedule-fields [value]="draft()" (changed)="patch($event)" />
        </div>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        <div>
          <button type="submit" class="btn" [disabled]="!draft().propertyId" i18n>
            Add to the homepage
          </button>
        </div>
      </form>
    }
    <section class="panel panel--flush">
      <div class="panel-head">
        <div>
          <h2 i18n>Featured listings</h2>
          <p class="small muted" i18n>
            Guests see these in this order. A listing that goes offline is left out until it is live
            again.
          </p>
        </div>
      </div>
      <ul class="list">
        @for (r of rows(); track r.f.id; let first = $first, last = $last) {
          <li>
            @if (r.p?.photos?.[0]; as cover) {
              <img class="thumb" [src]="cover.src" alt="" />
            } @else {
              <span class="thumb"></span>
            }
            <div class="grow">
              <p class="row">
                <strong>{{ r.p?.name }}</strong>
                @if (r.p?.status !== 'live') {
                  <span class="tag tag--bad" i18n>Not shown: offline</span>
                } @else {
                  <span class="tag" [class]="labels[r.state].tone">{{
                    labels[r.state].label
                  }}</span>
                }
              </p>
              <p class="small muted">{{ r.p?.type | term }}, {{ r.p?.location?.city }}</p>
              <p class="small muted">{{ dates(r.f) }}</p>
            </div>
            @if (canChange()) {
              <app-order-buttons
                [name]="r.p?.name ?? 'listing'"
                [first]="first"
                [last]="last"
                (moved)="service.moveFeatured(r.f.id, $event)"
              />
              <button type="button" class="btn btn--danger btn--sm" (click)="remove(r.f)" i18n>
                Remove<span class="sr-only"> {{ r.p?.name }}</span>
              </button>
            }
          </li>
        } @empty {
          <li class="empty" i18n>
            No featured listings. Guests do not see this part of the homepage.
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeaturedSettingsComponent {
  protected readonly service = inject(HomepageService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('homepage'));
  protected readonly labels = SHOW_LABELS;
  protected readonly dates = datesText;
  protected readonly draft = signal(start());
  protected readonly problem = signal<string | null>(null);

  protected readonly choices = computed(() => {
    const taken = new Set(this.service.featured().map((f) => f.propertyId));
    return this.service.liveListings().filter((p) => !taken.has(p.id));
  });
  protected readonly rows = computed(() =>
    this.service.featured().map((f) => ({
      f,
      p: this.service.listing(f.propertyId),
      state: showState(f, today()),
    })),
  );

  protected patch(change: Partial<FeaturedListing>): void {
    this.problem.set(null);
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected add(): void {
    const d = this.draft();
    this.problem.set(this.service.featureProblem(d));
    if (this.problem()) return;
    this.service.addFeatured(d);
    this.draft.set(start());
    this.toast.show($localize`${this.service.listing(d.propertyId)!.name}:name: is on the list`);
  }

  protected remove(f: FeaturedListing): void {
    this.service.removeFeatured(f);
    this.toast.show(
      $localize`${this.service.listing(f.propertyId)?.name}:name: is off the homepage`,
    );
  }
}
