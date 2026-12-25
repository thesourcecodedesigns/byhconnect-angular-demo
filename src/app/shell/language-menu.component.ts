import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';

import { LANGUAGES } from '../core/data/translations';
import { language, saveLanguage } from '../core/language';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../ui/icon.component';

/** Changes the language of the app. Its own name stays readable in every language. */
@Component({
  selector: 'app-language-menu',
  imports: [IconComponent, MatMenuModule],
  template: `
    <button type="button" class="link" [matMenuTriggerFor]="menu">
      <app-icon name="languages" /><span class="sr-only" i18n>Language:</span
      ><span class="name">{{ now }}</span>
    </button>
    <mat-menu #menu="matMenu" xPosition="before">
      @for (c of choices; track c.id) {
        <button
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="c.id === current"
          [attr.lang]="c.id || 'en'"
          (click)="choose(c.id)"
        >
          <span class="menu-row">
            {{ c.own }}
            @if (c.id === current) {
              <app-icon class="tick" name="check" [size]="18" />
            }
          </span>
        </button>
      }
    </mat-menu>
  `,
  styles: `
    button.link {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      min-height: 2.5rem;
      color: inherit;
      text-decoration: none;
    }
    .menu-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .tick {
      margin-left: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageMenuComponent {
  private readonly document = inject(DOCUMENT);
  private readonly toast = inject(ToastService);

  protected readonly current = language();
  protected readonly choices = [{ id: '' as const, own: 'English' }, ...LANGUAGES];
  protected readonly now = this.choices.find((c) => c.id === this.current)!.own;

  protected choose(id: (typeof this.choices)[number]['id']): void {
    if (id === this.current) return;
    // The texts of a page are translated once, when it loads.
    if (saveLanguage(id)) this.document.location.reload();
    else this.toast.show($localize`This browser does not keep the language.`);
  }
}
