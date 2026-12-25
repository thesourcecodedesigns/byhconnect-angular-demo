import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import { RULES, ruleChoices, ruleInfo } from '../../../core/data/search-rules';
import type { HomeTab, RuleBy, SearchRule } from '../../../core/models';
import { SettingsService } from '../../../core/services/settings.service';
import { TermPipe } from '../../../ui/term.pipe';

/** What a tile or a tag finds. The two fields stand side by side in a form grid. */
@Component({
  selector: 'app-rule-fields',
  imports: [TermPipe, MatFormFieldModule, MatSelectModule],
  template: `
    <mat-form-field>
      <mat-label i18n>Finds places by</mat-label>
      <mat-select [value]="rule().by" (valueChange)="changed.emit({ by: $event, value: '' })">
        @for (r of rules(); track r.by) {
          <mat-option [value]="r.by">{{ r.label }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
    @if (choices().length) {
      <mat-form-field>
        <mat-label>{{ label() }}</mat-label>
        <mat-select
          [value]="rule().value"
          (valueChange)="changed.emit({ by: rule().by, value: $event })"
        >
          @for (c of choices(); track c) {
            <mat-option [value]="c">{{ c | term }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RuleFieldsComponent {
  readonly rule = input.required<SearchRule>();
  /** The results it opens. Without one, it works in every tab. */
  readonly tab = input<HomeTab | null>(null);
  readonly changed = output<SearchRule>();
  private readonly settings = inject(SettingsService);

  protected readonly rules = computed(() =>
    RULES.filter((r) => !this.tab() || !r.tabs || r.tabs.includes(this.tab()!)),
  );
  protected readonly label = computed(() => ruleInfo(this.rule().by).label);
  protected readonly choices = computed(() => {
    const { by, value } = this.rule();
    const tabs: HomeTab[] = this.tab() ? [this.tab()!] : ['stay', 'restaurant', 'hall'];
    const types = this.settings
      .types()
      .filter((t) => tabs.some((k) => k === t.kind))
      .map((t) => t.type);
    const amenities = [...new Set(tabs.flatMap((k) => this.settings.offered(k)))];
    const list = ruleChoices(by as RuleBy, types, amenities);
    // Something that was switched off since then stays visible until it is changed.
    return value && !list.includes(value) ? [value, ...list] : list;
  });
}
