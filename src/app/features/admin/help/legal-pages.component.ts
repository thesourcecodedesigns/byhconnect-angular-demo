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

import type { LegalPageId } from '../../../core/models';
import { HelpService, LEGAL_NAMES } from '../../../core/services/help.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';

/** The terms, the privacy policy and the About page, each with its earlier versions. */
@Component({
  selector: 'app-legal-pages',
  imports: [DatePipe, MatFormFieldModule, MatInputModule],
  template: `
    <div class="row" role="group" aria-label="Page">
      @for (p of service.pages(); track p.id) {
        <button type="button" class="chip" [attr.aria-pressed]="id() === p.id" (click)="open(p.id)">
          {{ names[p.id] }}{{ p.draft === null ? '' : ', draft' }}
        </button>
      }
    </div>
    <div class="cols-main">
      <div class="stack" style="gap: 1.5rem">
        <form class="panel" (submit)="$event.preventDefault(); publish()">
          <div>
            <h2>{{ names[id()] }}</h2>
            <p class="small muted">
              Start a line with # to make it a heading, and leave an empty line between paragraphs.
            </p>
          </div>
          <mat-form-field>
            <mat-label>Text</mat-label>
            <textarea
              matInput
              rows="16"
              maxlength="40000"
              [readonly]="!canChange()"
              [value]="text()"
              (input)="text.set($any($event.target).value)"
              (change)="keepDraft()"
            ></textarea>
          </mat-form-field>
          @if (canChange()) {
            <mat-form-field>
              <mat-label>What changed</mat-label>
              <input
                matInput
                maxlength="120"
                autocomplete="off"
                [value]="note()"
                (input)="note.set($any($event.target).value)"
              />
            </mat-form-field>
            <div class="row">
              <button
                type="submit"
                class="btn"
                [disabled]="!changed() || !note().trim() || !text().trim()"
              >
                Publish to guests
              </button>
              <button
                type="button"
                class="btn btn--text"
                [disabled]="!changed()"
                (click)="discard()"
              >
                Discard draft
              </button>
            </div>
            <p class="small muted">
              Your draft is saved as you go. Ask a lawyer to check the terms and the privacy policy
              before real guests use the app.
            </p>
          }
        </form>
        <section class="panel panel--flush">
          <h2>Versions</h2>
          <ul class="list">
            @for (v of versions(); track v.at; let first = $first) {
              <li>
                <div class="grow">
                  <strong>{{ v.note }}</strong>
                  <p class="small muted">{{ v.by }}, {{ v.at | date: 'd MMM y, h:mm a' }}</p>
                </div>
                @if (first) {
                  <span class="tag tag--good">Guests see this</span>
                } @else if (canChange()) {
                  <button type="button" class="btn btn--text btn--sm" (click)="bringBack(v.text)">
                    Use as draft<span class="sr-only">: {{ v.note }}</span>
                  </button>
                }
              </li>
            }
          </ul>
        </section>
      </div>
      <section class="panel">
        <h2>{{ changed() ? 'Preview of the draft' : 'What guests see' }}</h2>
        <article>
          @for (b of blocks(); track $index) {
            @if (b.heading) {
              <h3>{{ b.text }}</h3>
            } @else {
              <p>{{ b.text }}</p>
            }
          }
        </article>
      </section>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1fr);
    }
    article {
      display: grid;
      gap: 0.75rem;
      max-width: 65ch;
      overflow-wrap: anywhere;
    }
    article p {
      white-space: pre-line;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalPagesComponent {
  protected readonly service = inject(HelpService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly names = LEGAL_NAMES;
  protected readonly canChange = computed(() => this.session.can('help'));
  protected readonly id = signal<LegalPageId>('terms');
  private readonly page = computed(() => this.service.pages().find((p) => p.id === this.id())!);
  protected readonly versions = computed(() => [...this.page().versions].reverse());
  private readonly live = computed(() => this.versions()[0].text);
  protected readonly text = linkedSignal(() => this.page().draft ?? this.live());
  protected readonly note = signal('');
  protected readonly changed = computed(() => this.text() !== this.live());
  protected readonly blocks = computed(() =>
    this.text()
      .split(/\n\s*\n|\n(?=#)|(?<=^#.*)\n/m)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) =>
        t.startsWith('#')
          ? { heading: true, text: t.replace(/^#+\s*/, '') }
          : { heading: false, text: t },
      ),
  );

  protected open(id: LegalPageId): void {
    this.id.set(id);
    this.note.set('');
  }

  protected keepDraft(): void {
    if (this.canChange()) this.service.saveDraft(this.id(), this.text());
  }

  protected discard(): void {
    this.service.saveDraft(this.id(), this.live());
    this.text.set(this.live());
  }

  protected bringBack(text: string): void {
    this.service.saveDraft(this.id(), text);
    this.toast.show('This version is now the draft. Publish it when you are ready.');
  }

  protected publish(): void {
    this.keepDraft();
    const problem = this.service.publish(this.id(), this.note());
    if (!problem) this.note.set('');
    this.toast.show(problem ?? `${LEGAL_NAMES[this.id()]} published`);
  }
}
