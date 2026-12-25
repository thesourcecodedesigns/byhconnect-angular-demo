import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { Review } from '../core/models';
import { IconComponent } from './icon.component';
import { TermPipe } from './term.pipe';

/** The rest of a review: stars for single points, what the guest praised, and their photos. */
@Component({
  selector: 'app-review-details',
  imports: [TermPipe, IconComponent],
  template: `
    @let r = review();
    @if (r.aspects.length) {
      <ul class="aspects small">
        @for (a of r.aspects; track a.name) {
          <li>
            {{ a.name | term }}
            <strong
              ><app-icon name="star" [size]="14" />{{ a.stars
              }}<span class="sr-only" i18n> out of 5</span></strong
            >
          </li>
        }
      </ul>
    }
    @if (r.tags.length) {
      <div class="row">
        @for (t of r.tags; track t) {
          <span class="tag">{{ t | term }}</span>
        }
      </div>
    }
    @if (r.photos.length) {
      <div class="photos">
        @for (src of r.photos; track src; let i = $index) {
          <img [src]="src" [alt]="texts.photoFromTheGuest(i + 1)" loading="lazy" />
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.625rem;
    }
    :host:empty {
      display: none;
    }
    .aspects {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 1.25rem;
    }
    .aspects li {
      display: flex;
      align-items: center;
      gap: 0.375rem;
    }
    strong {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
    }
    app-icon {
      color: var(--byh-rating-star);
    }
    .photos {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    img {
      width: 7rem;
      height: 5rem;
      object-fit: cover;
      border-radius: var(--byh-radius-sm);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewDetailsComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    photoFromTheGuest: (i: unknown) => $localize`Photo ${i}:i: from the guest`,
  };

  readonly review = input.required<Review>();
}
