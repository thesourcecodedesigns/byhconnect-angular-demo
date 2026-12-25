import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { IconComponent } from '../ui/icon.component';
import type { Crumb } from './breadcrumbs.service';

@Component({
  selector: 'app-breadcrumbs',
  imports: [IconComponent, RouterLink],
  template: `
    <nav aria-label="Breadcrumb" i18n-aria-label>
      <ol>
        @for (c of trail(); track $index) {
          <li>
            @if (!$first) {
              <app-icon name="chevron-right" [size]="16" />
            }
            @if ($last) {
              <span class="here" aria-current="page">{{ c.label }}</span>
            } @else if (c.link) {
              <a [routerLink]="c.link">{{ c.label }}</a>
            } @else {
              <span>{{ c.label }}</span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      font-size: var(--byh-text-md);
    }
    ol {
      display: flex;
      min-width: 0;
    }
    li {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      min-width: 2.5rem;
      margin-left: 0.375rem;
    }
    li:first-child {
      flex: none;
      margin-left: 0;
    }
    li:last-child {
      flex: 0 1 auto;
    }
    a,
    span {
      overflow: hidden;
      padding: 0.375rem 0;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    a {
      text-decoration: none;
    }
    a:hover {
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    a:focus-visible {
      outline-offset: -2px;
    }
    .here {
      font-weight: 700;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BreadcrumbsComponent {
  readonly trail = input.required<Crumb[]>();
}
