import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import {
  DESCRIPTION_LIMIT,
  DESCRIPTION_STYLES,
  missingForDescription,
  writeDescription,
} from '../../../core/data/description-writer';
import type { DescriptionStyle, Property } from '../../../core/models';
import { PropertiesService } from '../../../core/services/properties.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';

/** Suggests a description. The partner edits it and decides whether to use it. */
@Component({
  selector: 'app-description-draft',
  imports: [IconComponent, MatFormFieldModule, MatInputModule],
  template: `
    @if (draft(); as d) {
      <section class="draft" aria-labelledby="draft-title">
        <div class="row">
          <app-icon name="sparkles" />
          <h3 id="draft-title" i18n>Suggested description</h3>
          <span class="tag tag--info" i18n>Sample AI text</span>
        </div>
        <p class="small muted" i18n>
          Written from your listing details. Guests cannot see it. Check the facts and edit anything
          before you use it.
        </p>
        <div class="row" role="group" aria-label="Writing style" i18n-aria-label>
          @for (s of styles; track s.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="d.style === s.id"
              (click)="write(s.id, 0)"
            >
              {{ s.name }}
            </button>
          }
        </div>
        <mat-form-field>
          <mat-label i18n>Draft</mat-label>
          <textarea
            matInput
            rows="6"
            [attr.maxlength]="limit"
            [value]="d.text"
            (input)="edit($any($event.target).value)"
          ></textarea>
          <mat-hint align="end" i18n>{{ d.text.length }} of {{ limit }}</mat-hint>
        </mat-form-field>
        @if (missing()) {
          <p class="small muted" i18n>
            For a fuller draft, add {{ missing() }}, then write another.
          </p>
        }
        <div class="row">
          <button type="button" class="btn" [disabled]="!d.text.trim()" (click)="accept()" i18n>
            Use this text
          </button>
          <button
            type="button"
            class="btn btn--outline"
            (click)="write(d.style, d.variant + 1)"
            i18n
          >
            <app-icon name="refresh-cw" [size]="16" />Write another
          </button>
          <button type="button" class="btn btn--text" (click)="discard()" i18n>Discard</button>
        </div>
      </section>
    } @else {
      <button type="button" class="btn btn--outline" (click)="write('friendly', 0)" i18n>
        <app-icon name="sparkles" [size]="16" />Draft with AI
      </button>
    }
  `,
  styles: `
    .draft {
      display: grid;
      gap: 0.75rem;
      padding: 1rem;
      border-radius: var(--byh-radius-md);
      background: var(--byh-bg-cream-subtle);
      border: 1px dashed var(--byh-border-control);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DescriptionDraftComponent {
  readonly property = input.required<Property>();
  /** The approved text. The parent puts it in the form; saving the listing publishes it. */
  readonly use = output<string>();

  private readonly service = inject(PropertiesService);
  private readonly confirm = inject(ConfirmService);

  protected readonly styles = DESCRIPTION_STYLES;
  protected readonly limit = DESCRIPTION_LIMIT;
  protected readonly draft = computed(() => this.property().descriptionDraft ?? null);
  protected readonly missing = computed(() =>
    missingForDescription(this.property())
      .join(', ')
      .replace(/, ([^,]*)$/, ' and $1'),
  );

  protected async write(style: DescriptionStyle, variant: number): Promise<void> {
    const draft = this.draft();
    if (draft?.style === style && draft.variant === variant) return;
    if (!(await this.mayDropEdits($localize`Replace your edited draft?`, $localize`Replace draft`)))
      return;
    const text = writeDescription(this.property(), style, variant);
    this.service.setDescriptionDraft(this.property().id, { text, style, variant, edited: false });
  }

  protected edit(text: string): void {
    this.service.setDescriptionDraft(this.property().id, { ...this.draft()!, text, edited: true });
  }

  protected accept(): void {
    this.use.emit(this.draft()!.text.trim());
    this.service.setDescriptionDraft(this.property().id, null);
  }

  protected async discard(): Promise<void> {
    if (!(await this.mayDropEdits($localize`Discard your edited draft?`, $localize`Discard draft`)))
      return;
    this.service.setDescriptionDraft(this.property().id, null);
  }

  private async mayDropEdits(title: string, action: string): Promise<boolean> {
    if (!this.draft()?.edited) return true;
    const answer = await this.confirm.ask({
      title,
      body: $localize`The changes you typed in the draft are lost. Your current description stays as it is.`,
      action,
      keep: $localize`Keep editing`,
    });
    return !!answer;
  }
}
