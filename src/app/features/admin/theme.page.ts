import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { isHex } from '../../core/data/colour';
import { THEME_PRESETS, isDarkened, sameTheme } from '../../core/data/themes';
import type { ThemeColours } from '../../core/models';
import { SessionService } from '../../core/services/session.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';
import { ThemePreviewComponent } from './theme-preview.component';

/** The colours of the whole app, for vendors, staff and super admins. */
@Component({
  selector: 'app-theme-page',
  imports: [IconComponent, MatFormFieldModule, MatInputModule, ThemePreviewComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Theme</h1>
          <p i18n>
            The colours everyone sees in this app. Each person chooses light or dark for themselves,
            in the top bar.
          </p>
        </div>
      </div>
      @if (!canChange()) {
        <p class="notice">
          <app-icon name="lock" /><span i18n>You can see the theme but not change it.</span>
        </p>
      }
      <div class="cols-main">
        <div class="stack">
          <section class="panel">
            <h2 i18n>Colours</h2>
            <div class="choices" role="group" aria-label="Ready-made colours" i18n-aria-label>
              @for (p of presets; track p.name) {
                <button
                  type="button"
                  class="choice"
                  [disabled]="!canChange()"
                  [attr.aria-pressed]="same(p, draft())"
                  (click)="pick(p)"
                >
                  <i [style.background]="p.main"></i><i [style.background]="p.accent"></i>
                  <strong>{{ p.name }}</strong>
                </button>
              }
            </div>
            @if (canChange()) {
              <h3 i18n>Or choose your own</h3>
              <div class="form-grid">
                @for (f of fields; track f.key) {
                  <div>
                    <div class="colour">
                      <input
                        type="color"
                        [value]="draft()[f.key]"
                        [attr.aria-label]="texts.pickThe(f.label.toLowerCase())"
                        (input)="set(f.key, $any($event.target).value)"
                      />
                      <mat-form-field>
                        <mat-label>{{ f.label }}</mat-label>
                        <input
                          matInput
                          maxlength="7"
                          autocomplete="off"
                          spellcheck="false"
                          [value]="text()[f.key]"
                          [attr.aria-invalid]="!valid(f.key)"
                          [attr.aria-describedby]="'about-' + f.key"
                          (input)="set(f.key, $any($event.target).value)"
                        />
                      </mat-form-field>
                    </div>
                    <p class="small" [id]="'about-' + f.key" [class.bad]="!valid(f.key)">
                      @if (!valid(f.key)) {
                        <ng-container i18n>Enter a colour code such as #14284b.</ng-container>
                      } @else if (darkened()[f.key]) {
                        <ng-container i18n
                          >Shown darker than this, so the text on it can be read.</ng-container
                        >
                      } @else {
                        {{ f.hint }}
                      }
                    </p>
                  </div>
                }
              </div>
              <div class="row">
                <button
                  type="button"
                  class="btn"
                  [disabled]="!changed() || !allValid()"
                  (click)="save()"
                  i18n
                >
                  Use these colours
                </button>
                @if (changed()) {
                  <button type="button" class="btn btn--text" (click)="pick(service.theme())" i18n>
                    Undo changes
                  </button>
                }
              </div>
            }
            <p class="small muted" i18n>
              Green, yellow and red labels keep their colours in every theme, so they always mean
              the same.
            </p>
          </section>
        </div>
        <section class="stack">
          <h2 i18n>Preview</h2>
          <p class="small muted" i18n>Light</p>
          <app-theme-preview [theme]="draft()" mode="light" />
          <p class="small muted" i18n>Dark</p>
          <app-theme-preview [theme]="draft()" mode="dark" />
        </section>
      </div>
    </div>
  `,
  styles: `
    .choices {
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
    }
    .choice {
      align-items: center;
      gap: 0.25rem;
    }
    .choice:disabled {
      cursor: default;
    }
    .choice strong {
      margin-left: 0.5rem;
    }
    i {
      flex: none;
      width: 1.25rem;
      height: 1.75rem;
      border: 1px solid var(--byh-border-control);
      border-radius: 0.25rem;
    }
    .colour {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    input[type='color'] {
      flex: none;
      width: 3rem;
      height: 3rem;
      padding: 0.1875rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-md);
      background: var(--byh-bg-surface);
      cursor: pointer;
    }
    .bad {
      color: var(--byh-text-brand);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemePage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    pickThe: (label: unknown) => $localize`Pick the ${label}:label:`,
  };

  protected readonly service = inject(ThemeService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly presets = THEME_PRESETS;
  protected readonly same = sameTheme;
  protected readonly fields: { key: keyof ThemeColours; label: string; hint: string }[] = [
    {
      key: 'main',
      label: $localize`Main colour`,
      hint: $localize`The sidebar, buttons, links and background tint`,
    },
    {
      key: 'accent',
      label: $localize`Accent colour`,
      hint: $localize`The strongest button and the counters`,
    },
  ];

  protected readonly canChange = computed(() => this.session.can('settings'));
  /** What is typed, which may not be a colour yet. */
  protected readonly text = signal<ThemeColours>(this.service.theme());
  /** The last real colours, for the preview. */
  protected readonly draft = signal<ThemeColours>(this.service.theme());
  protected readonly darkened = computed(() => isDarkened(this.draft()));
  protected readonly changed = computed(() => !sameTheme(this.draft(), this.service.theme()));
  protected readonly allValid = computed(() => this.fields.every((f) => this.valid(f.key)));

  protected valid(key: keyof ThemeColours): boolean {
    return isHex(this.text()[key].trim());
  }

  protected set(key: keyof ThemeColours, value: string): void {
    this.text.update((t) => ({ ...t, [key]: value }));
    const colour = value.trim().toLowerCase();
    if (isHex(colour)) this.draft.update((d) => ({ ...d, [key]: colour }));
  }

  protected pick({ main, accent }: ThemeColours): void {
    this.text.set({ main, accent });
    this.draft.set({ main, accent });
  }

  protected save(): void {
    if (!this.changed() || !this.allValid()) return;
    this.service.save(this.draft());
    this.toast.show($localize`Colours changed for everyone`);
  }
}
