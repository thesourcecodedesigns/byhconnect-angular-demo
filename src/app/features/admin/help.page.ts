import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';
import { HelpAnswersComponent } from './help/help-answers.component';
import { HelpTopicsComponent } from './help/help-topics.component';
import { LegalPagesComponent } from './help/legal-pages.component';

type Tab = 'answers' | 'topics' | 'legal';

/** What guests can read in the app: help answers, how to reach support, and the legal pages. */
@Component({
  selector: 'app-help-page',
  imports: [HelpAnswersComponent, HelpTopicsComponent, IconComponent, LegalPagesComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Help and legal pages</h1>
          <p i18n>What guests read in the Book Your Hour app. Changes show at once.</p>
        </div>
      </div>
      <div class="row" role="group" aria-label="Parts" i18n-aria-label>
        @for (t of tabs; track t.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="tab() === t.id"
            (click)="tab.set(t.id)"
          >
            {{ t.label }}
          </button>
        }
      </div>
      @if (!session.can('help')) {
        <p class="notice">
          <app-icon name="lock" /><span i18n>You can see these pages but not change them.</span>
        </p>
      }
      @switch (tab()) {
        @case ('answers') {
          <app-help-answers />
        }
        @case ('topics') {
          <app-help-topics />
        }
        @case ('legal') {
          <app-legal-pages />
        }
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpPage {
  protected readonly session = inject(SessionService);
  protected readonly tab = signal<Tab>('answers');
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'answers', label: $localize`Help answers` },
    { id: 'topics', label: $localize`Topics and contact` },
    { id: 'legal', label: $localize`Legal pages` },
  ];
}
