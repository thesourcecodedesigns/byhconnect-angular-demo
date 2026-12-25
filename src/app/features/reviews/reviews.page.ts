import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { GuestGroup } from '../../core/models';
import { EngagementService } from '../../core/services/engagement.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-reviews-page',
  imports: [DatePipe, DecimalPipe, IconComponent, MatFormFieldModule, MatInputModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Reviews</h1>
          <p>
            {{ session.property()?.name }}
            @if (session.property()?.rating; as rating) {
              is rated {{ rating | number: '1.1-1' }} from
              {{ session.property()!.reviewCount | number }} reviews
            }
          </p>
        </div>
      </div>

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
              <h2>{{ r.guestName }}</h2>
              <p class="small muted">{{ r.group }}, {{ r.date | date: 'd MMM y' }}</p>
            </div>
            <span class="row strong"
              ><app-icon class="star" name="star" [size]="18" />{{ r.rating
              }}<span class="sr-only"> out of 5</span></span
            >
          </div>
          <p>{{ r.text }}</p>
          @if (r.reply) {
            <div class="notice">
              <div>
                <strong>Your reply</strong>
                <p>{{ r.reply.text }}</p>
              </div>
            </div>
          } @else if (!session.canManage()) {
            <p class="small muted">Owners and managers can reply.</p>
          } @else if (replying() === r.id) {
            <form class="stack" (submit)="$event.preventDefault(); send(r.id, reply.value)">
              <mat-form-field>
                <mat-label>Public reply to {{ r.guestName }}</mat-label>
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
            <div>
              <button type="button" class="btn btn--outline btn--sm" (click)="replying.set(r.id)">
                Reply
              </button>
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
  private readonly service = inject(EngagementService);
  private readonly toast = inject(ToastService);

  protected readonly group = signal<GuestGroup | null>(null);
  protected readonly replying = signal<string | null>(null);

  protected readonly groups = computed(() =>
    (['Solo', 'Business', 'Group', 'Family'] as GuestGroup[])
      .map((name) => {
        const list = this.service.reviews().filter((r) => r.group === name);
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

  protected send(id: string, text: string): void {
    if (!text.trim()) return;
    this.service.replyToReview(id, text.trim());
    this.replying.set(null);
    this.toast.show('Reply posted');
  }
}
