import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { HIDE_REASONS, type ReviewRow, ReviewsService } from '../../core/services/reviews.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { ReviewDetailsComponent } from '../../ui/review-details.component';
import { reviewerName } from '../../core/data/ratings';
import { TermPipe } from '../../ui/term.pipe';

type Tab = 'reported' | 'all' | 'hidden';

/** Where Book Your Hour checks reported reviews and hides those that break the rules. */
@Component({
  selector: 'app-admin-reviews-page',
  imports: [
    TermPipe,
    DatePipe,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    ReviewDetailsComponent,
    RouterLink,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Guest reviews</h1>
          <p i18n>
            Hide a review when it is abusive, fake or breaks another rule. A low rating alone is not
            a reason. Hidden reviews do not count in a property’s rating.
          </p>
        </div>
      </div>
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
          <mat-form-field class="search">
            <mat-label i18n>Search by guest, property or words</mat-label>
            <input
              matInput
              type="search"
              [value]="words()"
              (input)="words.set($any($event.target).value)"
            />
          </mat-form-field>
        </div>
        <ul class="list">
          @for (row of rows(); track row.review.id) {
            @let r = row.review;
            <li>
              <div class="grow">
                <p class="row">
                  <strong
                    ><span aria-hidden="true">{{ r.rating }} ★</span
                    ><span class="sr-only" i18n>{{ r.rating }} out of 5</span></strong
                  >
                  <strong>{{ row.property.name }}</strong>
                  @if (r.hidden) {
                    <span class="tag tag--bad" i18n>Hidden</span>
                  }
                </p>
                <p class="said">{{ r.text }}</p>
                <app-review-details [review]="r" />
                <p class="small muted">
                  @if (session.can('guests', 'see')) {
                    <a class="who" [routerLink]="['/admin/guests', r.guestId]">{{ r.guestName }}</a>
                  } @else {
                    {{ r.guestName }}
                  }
                  <ng-container i18n>on {{ r.date | date: 'd MMM y' }}</ng-container>
                  @if (r.hideName) {
                    <ng-container i18n>(others see “{{ name(r) }}”)</ng-container>
                  }
                </p>
                @if (r.hidden) {
                  <p class="small" i18n>
                    Hidden by {{ r.hidden.by }} on {{ r.hidden.at | date: 'd MMM y' }}:
                    {{ r.hidden.reason | term }}
                  </p>
                } @else if (r.report) {
                  <p class="small report">
                    <app-icon name="flag" [size]="16" />
                    <span i18n
                      >{{ r.report.keptAt ? texts.checkedAndKept : '' }}Reported by
                      {{ r.report.by }}: {{ r.report.reason | term }}</span
                    >
                  </p>
                }
              </div>
              @if (canChange()) {
                <div class="row">
                  @if (r.hidden) {
                    <button
                      type="button"
                      class="btn btn--outline btn--sm"
                      (click)="restore(row)"
                      i18n
                    >
                      Put back<span class="sr-only"> the review by {{ r.guestName }}</span>
                    </button>
                  } @else {
                    @if (r.report && !r.report.keptAt) {
                      <button
                        type="button"
                        class="btn btn--outline btn--sm"
                        (click)="keep(row)"
                        i18n
                      >
                        Keep<span class="sr-only"> the review by {{ r.guestName }}</span>
                      </button>
                    }
                    <button type="button" class="btn btn--danger btn--sm" (click)="hide(row)" i18n>
                      Hide<span class="sr-only"> the review by {{ r.guestName }}</span>
                    </button>
                  }
                </div>
              }
            </li>
          } @empty {
            <li class="empty">
              {{
                words().trim()
                  ? texts.noReviewsMatch
                  : tab() === 'reported'
                    ? texts.noReportedReviewsVendors
                    : texts.noReviewsHere
              }}
            </li>
          }
        </ul>
      </section>
    </div>
  `,
  styles: `
    .search {
      max-width: 22rem;
    }
    .said {
      max-width: 65ch;
      margin: 0.25rem 0;
      overflow-wrap: anywhere;
    }
    .report {
      display: flex;
      gap: 0.375rem;
    }
    .who {
      text-underline-offset: 3px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminReviewsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    checkedAndKept: $localize`Checked and kept. `,
    noReviewsMatch: $localize`No reviews match.`,
    noReportedReviewsVendors: $localize`No reported reviews. Vendors can report one from their Reviews page.`,
    noReviewsHere: $localize`No reviews here.`,
  };

  /** Set by the link on a guest's page. */
  readonly search = input<string>();

  protected readonly session = inject(SessionService);
  private readonly service = inject(ReviewsService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly name = reviewerName;
  protected readonly canChange = computed(() => this.session.can('reviews'));
  protected readonly words = linkedSignal(() => this.search() ?? '');
  /** Starts with the reports. A link to one guest starts with everything they wrote. */
  protected readonly tab = linkedSignal<Tab>(() => (this.search() ? 'all' : 'reported'));
  private readonly lists = computed<Record<Tab, ReviewRow[]>>(() => ({
    reported: this.service.reported(),
    all: this.service.all(),
    hidden: this.service.all().filter((r) => r.review.hidden),
  }));
  protected readonly tabs = computed(() =>
    (
      [
        ['reported', $localize`Reported`],
        ['all', $localize`All reviews`],
        ['hidden', $localize`Hidden`],
      ] as [Tab, string][]
    ).map(([id, label]) => ({ id, label, count: this.lists()[id].length })),
  );
  protected readonly rows = computed(() => {
    const words = this.words().trim().toLowerCase();
    return this.lists()[this.tab()].filter(({ review: r, property }) =>
      `${r.guestName} ${property.name} ${r.text}`.toLowerCase().includes(words),
    );
  });

  protected async hide({ review, property }: ReviewRow): Promise<void> {
    const reason = await this.confirm.ask({
      title: $localize`Hide the review by ${review.guestName}:guestName:?`,
      body: $localize`Guests can no longer see it, and it stops counting in the rating of ${property.name}:name:. You can put it back later.`,
      action: $localize`Hide review`,
      danger: true,
      reasons: HIDE_REASONS,
    });
    if (!reason) return;
    this.service.hide(review.id, reason);
    this.toast.show($localize`Review hidden`);
  }

  protected keep({ review }: ReviewRow): void {
    this.service.keep(review.id);
    this.toast.show($localize`The review stays, and the report is closed`);
  }

  protected restore({ review }: ReviewRow): void {
    this.service.restore(review.id);
    this.toast.show($localize`Guests can see the review again`);
  }
}
