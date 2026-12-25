import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { LANGUAGES, type TextState } from '../../core/data/translations';
import type { Language, TextGroup } from '../../core/models';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { type TextRow, TranslationsService } from '../../core/services/translations.service';
import { IconComponent } from '../../ui/icon.component';

const STATES: Record<TextState, { label: string; tone: string }> = {
  waiting: { label: $localize`To approve`, tone: 'tag--wait' },
  old: { label: $localize`English has changed`, tone: 'tag--bad' },
  missing: { label: $localize`Not translated`, tone: 'tag--info' },
  approved: { label: $localize`Approved`, tone: 'tag--good' },
};
const GROUPS: { id: TextGroup; label: string }[] = [
  { id: 'listings', label: $localize`Listings` },
  { id: 'events', label: $localize`Movies and events` },
  { id: 'help', label: $localize`Help answers` },
];

/** Where Book Your Hour writes and approves the Hindi and Malayalam texts of the guest app. */
@Component({
  selector: 'app-translations-page',
  imports: [DatePipe, IconComponent, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Translations</h1>
          <p i18n>
            Guests who choose Hindi or Malayalam read the approved texts. Everything else stays in
            English.
          </p>
        </div>
      </div>
      @if (!canChange()) {
        <p class="notice">
          <app-icon name="lock" /><span i18n
            >You can read the translations but not change them.</span
          >
        </p>
      }
      <div class="filters">
        <mat-form-field>
          <mat-label i18n>Language</mat-label>
          <mat-select [(value)]="language">
            @for (l of languages; track l.id) {
              <mat-option [value]="l.id">{{ l.name }} ({{ l.own }})</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label i18n>Texts of</mat-label>
          <mat-select [(value)]="group">
            <mat-option value="" i18n>Everything</mat-option>
            @for (g of groups; track g.id) {
              <mat-option [value]="g.id">{{ g.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label i18n>Search by name or words</mat-label>
          <input
            matInput
            type="search"
            [value]="words()"
            (input)="words.set($any($event.target).value)"
          />
        </mat-form-field>
      </div>
      <div class="row" role="group" aria-label="State" i18n-aria-label>
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="!state()"
          (click)="state.set('')"
          i18n
        >
          All <span class="num">{{ inGroup().length }}</span>
        </button>
        @for (s of counts(); track s.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="state() === s.id"
            (click)="state.set(s.id)"
          >
            {{ s.label }} <span class="num">{{ s.count }}</span>
          </button>
        }
      </div>
      <section class="panel panel--flush">
        <ul class="list">
          @for (r of rows(); track r.source.key) {
            <li>
              <div class="grow">
                <p class="row">
                  <strong>{{ r.source.owner }}</strong>
                  <span class="muted small">{{ r.source.part }}</span>
                  <span class="tag" [class]="states[r.state].tone">{{
                    states[r.state].label
                  }}</span>
                </p>
                <p class="said small muted" lang="en">{{ r.source.text }}</p>
                @if (editing() === r.source.key) {
                  <form
                    class="edit"
                    (submit)="$event.preventDefault(); save(r, words2.value, true)"
                  >
                    <mat-form-field>
                      <mat-label>{{ languageName() }}</mat-label>
                      <textarea
                        matInput
                        #words2
                        rows="4"
                        maxlength="1500"
                        [lang]="language()"
                        [value]="r.translation?.text ?? ''"
                      ></textarea>
                    </mat-form-field>
                    <div class="row">
                      <button type="submit" class="btn btn--sm" i18n>Save and approve</button>
                      <button
                        type="button"
                        class="btn btn--outline btn--sm"
                        (click)="save(r, words2.value, false)"
                        i18n
                      >
                        Save, approve later
                      </button>
                      <button
                        type="button"
                        class="btn btn--text btn--sm"
                        (click)="editing.set(null)"
                        i18n
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                } @else if (r.translation; as t) {
                  <p class="said" [lang]="language()">{{ t.text }}</p>
                  <p class="small muted">{{ t.by }}, {{ t.at | date: 'd MMM y' }}</p>
                  @if (r.state === 'old') {
                    <p class="small" i18n>
                      Guests read the English until somebody checks this text against it.
                    </p>
                  }
                }
              </div>
              @if (canChange() && editing() !== r.source.key) {
                <div class="row">
                  @if (r.state === 'waiting') {
                    <button
                      type="button"
                      class="btn btn--sm"
                      (click)="save(r, r.translation!.text, true)"
                      i18n
                    >
                      Approve<span class="sr-only"
                        >, {{ r.source.part }}, {{ r.source.owner }}</span
                      >
                    </button>
                  }
                  <button
                    type="button"
                    class="btn btn--outline btn--sm"
                    (click)="editing.set(r.source.key)"
                  >
                    {{ r.translation ? texts.edit : texts.translate
                    }}<span class="sr-only">, {{ r.source.part }}, {{ r.source.owner }}</span>
                  </button>
                </div>
              }
            </li>
          } @empty {
            <li class="empty" i18n>No texts match.</li>
          }
        </ul>
      </section>
    </div>
  `,
  styles: `
    .filters {
      display: grid;
      gap: 0.75rem;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
      max-width: 50rem;
    }
    li {
      align-items: flex-start;
    }
    .said {
      max-width: 70ch;
      margin: 0.25rem 0;
      overflow-wrap: anywhere;
      white-space: pre-line;
    }
    .edit {
      display: grid;
      gap: 0.5rem;
      max-width: 45rem;
      margin-top: 0.5rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TranslationsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    edit: $localize`Edit`,
    translate: $localize`Translate`,
  };

  private readonly service = inject(TranslationsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('translations'));
  protected readonly languages = LANGUAGES;
  protected readonly groups = GROUPS;
  protected readonly states = STATES;

  protected readonly language = signal<Language>('hi');
  protected readonly group = signal<TextGroup | ''>('');
  protected readonly state = signal<TextState | ''>('');
  protected readonly words = signal('');
  protected readonly languageName = computed(
    () => LANGUAGES.find((l) => l.id === this.language())!.name,
  );
  /** The text whose form is open. Another language closes it, so nothing is saved in the wrong one. */
  protected readonly editing = linkedSignal<Language, string | null>({
    source: this.language,
    computation: () => null,
  });

  protected readonly inGroup = computed(() => {
    const words = this.words().trim().toLowerCase();
    return this.service
      .rows(this.language())
      .filter(
        ({ source: s, translation: t }) =>
          (!this.group() || s.group === this.group()) &&
          `${s.owner} ${s.text} ${t?.text ?? ''}`.toLowerCase().includes(words),
      );
  });
  protected readonly counts = computed(() =>
    (Object.keys(STATES) as TextState[]).map((id) => ({
      id,
      label: STATES[id].label,
      count: this.inGroup().filter((r) => r.state === id).length,
    })),
  );
  protected readonly rows = computed(() =>
    this.inGroup().filter((r) => !this.state() || r.state === this.state()),
  );

  protected save(row: TextRow, text: string, approved: boolean): void {
    if (!text.trim() && !row.translation) {
      this.toast.show($localize`Write the text first`);
      return;
    }
    this.service.save(row.source, this.language(), text, approved);
    this.editing.set(null);
    this.toast.show(
      !text.trim()
        ? $localize`Removed. Guests read the English.`
        : approved
          ? $localize`Guests now read it in ${this.languageName()}:languageName:`
          : $localize`Saved. Guests see it once it is approved.`,
    );
  }
}
