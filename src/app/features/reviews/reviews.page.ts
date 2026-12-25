import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { aspectAverages, reviewerName } from '../../core/data/ratings';
import type { GuestGroup, Review } from '../../core/models';
import { EngagementService } from '../../core/services/engagement.service';
import { HIDE_REASONS } from '../../core/services/reviews.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { ReviewDetailsComponent } from '../../ui/review-details.component';

@Component({
  selector: 'app-reviews-page',
  imports: [
    DatePipe,
    DecimalPipe,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    ReviewDetailsComponent,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Reviews</h1>
          <p>
            {{ session.property()?.name }}
            @if (service.rating().rating; as rating) {
              is rated {{ rating | number: '1.1-1' }} from
              {{ service.rating().count | number }} reviews
            }
          </p>
        </div>
      </div>

      @if (aspects().length) {
        <dl class="stats">
          @for (a of aspects(); track a.name) {
            <div>
              <dt>{{ a.name }}</dt>
              <dd class="num">{{ a.average | number: '1.1-1' }}</dd>
              <p>{{ a.count }} recent {{ a.count === 1 ? 'review' : 'reviews' }}</p>
            </div>
          }
        </dl>
      }

      <div class="row" role="group" aria-label="Guest type">
        <button type="button" class="chip" [attr.aria-pressed]="!group()" (click)="group.set(null)">
          All recent
        </button>
        @for (g of groups(); track g.name) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="group() === g.name"
            (click)="group.set(g.name)"
          >
            {{ g.name }}
            <span class="num">{{ g.average | number: '1.1-1' }}</span>
          </button>
        }
      </div>

      @for (r of shown(); track r.id) {
        <article class="panel">
          <div class="panel-head">
            <div>
              <h2>{{ name(r) }}</h2>
              <p class="small muted">{{ r.group }}, {{ r.date | date: 'd MMM y' }}</p>
            </div>
            <span class="row strong"
              ><app-icon class="star" name="star" [size]="18" />{{ r.rating
              }}<span class="sr-only"> out of 5</span></span
            >
          </div>
          <p>{{ r.text }}</p>
          <app-review-details [review]="r" />
          @if (r.hidden) {
            <p class="notice">
              <app-icon name="ban" />
              <span
                >Book Your Hour has hidden this review: {{ r.hidden.reason.toLowerCase() }}. Guests
                cannot see it, and it does not count in your rating.</span
              >
            </p>
          } @else if (r.report) {
            <p class="small muted">
              {{
                r.report.keptAt
                  ? 'Book Your Hour checked this review. It follows the rules, so it stays.'
                  : 'Reported by ' + r.report.by + '. Book Your Hour is checking it.'
              }}
            </p>
          }
          @if (r.reply) {
            <div class="notice">
              <div>
                <strong>Your reply</strong>
                <p>{{ r.reply.text }}</p>
              </div>
            </div>
          } @else if (r.hidden) {
            <!-- Nobody can see a reply to a hidden review. -->
          } @else if (!session.canManage()) {
            <p class="small muted">Owners and managers can reply.</p>
          } @else if (replying() === r.id) {
            <form class="stack" (submit)="$event.preventDefault(); send(r.id, reply.value)">
              <mat-form-field>
                <mat-label>Public reply to {{ name(r) }}</mat-label>
                <textarea matInput #reply rows="3" maxlength="600"></textarea>
                <mat-hint>You can reply once, and it cannot be edited afterwards.</mat-hint>
              </mat-form-field>
              <div class="row">
                <button type="submit" class="btn">Post reply</button>
                <button type="button" class="btn btn--text" (click)="replying.set(null)">
                  Close
                </button>
              </div>
            </form>
          } @else {
            <div class="row">
              <button type="button" class="btn btn--outline btn--sm" (click)="replying.set(r.id)">
                Reply
              </button>
              @if (!r.report) {
                <button type="button" class="btn btn--text btn--sm" (click)="report(r)">
                  Report<span class="sr-only"> the review by {{ name(r) }}</span>
                </button>
              }
            </div>
          }
        </article>
      } @empty {
        <section class="panel">
          <p class="empty">No reviews yet. Guests can write one after their visit.</p>
        </section>
      }
    </div>
  `,
  styles: `
    .star {
      color: var(--byh-rating-star);
    }
    article {
      max-width: 50rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewsPage {
  protected readonly session = inject(SessionService);
  protected readonly service = inject(EngagementService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  /** Guests can hide part of their name from everyone except Book Your Hour. */
  protected readonly name = reviewerName;
  protected readonly aspects = computed(() => aspectAverages(this.service.reviews()));
  protected readonly group = signal<GuestGroup | null>(null);
  protected readonly replying = signal<string | null>(null);

  protected readonly groups = computed(() =>
    (['Solo', 'Business', 'Group', 'Family'] as GuestGroup[])
      .map((name) => {
        const list = this.service.reviews().filter((r) => r.group === name && !r.hidden);
        return {
          name,
          count: list.length,
          average: list.reduce((sum, r) => sum + r.rating, 0) / (list.length || 1),
        };
      })
      .filter((g) => g.count),
  );
  protected readonly shown = computed(() =>
    this.service.reviews().filter((r) => !this.group() || r.group === this.group()),
  );

  protected async report(r: Review): Promise<void> {
    const reason = await this.confirm.ask({
      title: `Report the review by ${reviewerName(r)}?`,
      body: 'Book Your Hour checks it and hides it if it breaks the rules. A low rating alone is not a reason. You can report a review once.',
      action: 'Report review',
      reasons: HIDE_REASONS,
    });
    if (!reason) return;
    this.service.reportReview(r.id, reason);
    this.toast.show('Reported. Book Your Hour will check it.');
  }

  protected send(id: string, text: string): void {
    if (!text.trim()) return;
    this.service.replyToReview(id, text.trim());
    this.replying.set(null);
    this.toast.show('Reply posted');
  }
}
