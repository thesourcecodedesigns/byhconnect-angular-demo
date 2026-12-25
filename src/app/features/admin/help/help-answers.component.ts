import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import type { HelpArticle } from '../../../core/models';
import { HelpService } from '../../../core/services/help.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';
import { TermPipe } from '../../../ui/term.pipe';

/** Fewer votes than this say little about an answer. */
const ENOUGH = 20;

/** Questions and answers of the help centre, with what guests think of them. */
@Component({
  selector: 'app-help-answers',
  imports: [
    TermPipe,
    DatePipe,
    IconComponent,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    @if (draft(); as d) {
      <form class="panel" #form (submit)="$event.preventDefault(); save()">
        <h2>{{ d.id ? texts.editAnswer : texts.newAnswer }}</h2>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Topic</mat-label>
            <mat-select [value]="d.topicId" (valueChange)="setTopic($event)">
              @for (t of service.topics(); track t.id) {
                <mat-option [value]="t.id">{{ t.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Group</mat-label>
            <mat-select [value]="d.group" (valueChange)="patch({ group: $event })">
              @for (g of groups(); track g) {
                <mat-option [value]="g">{{ g | term }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        <mat-form-field>
          <mat-label i18n>Question</mat-label>
          <input
            matInput
            maxlength="120"
            autocomplete="off"
            [value]="d.question"
            (input)="patch({ question: $any($event.target).value })"
          />
        </mat-form-field>
        <mat-form-field>
          <mat-label i18n>Answer</mat-label>
          <textarea
            matInput
            rows="5"
            maxlength="2000"
            [value]="d.answer"
            (input)="patch({ answer: $any($event.target).value })"
          ></textarea>
          @if (d.yes + d.no) {
            <mat-hint i18n>A new answer starts with no votes</mat-hint>
          }
        </mat-form-field>
        <div class="row">
          <mat-checkbox [checked]="d.on" (change)="patch({ on: $event.checked })" i18n
            >Guests can see it</mat-checkbox
          >
          <mat-checkbox [checked]="d.frequent" (change)="patch({ frequent: $event.checked })" i18n
            >List it under “Frequently asked”</mat-checkbox
          >
        </div>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        <div class="row">
          <button type="submit" class="btn" i18n>Save answer</button>
          <button type="button" class="btn btn--text" (click)="draft.set(null)" i18n>Cancel</button>
        </div>
      </form>
    }
    <section class="panel panel--flush">
      <div class="panel-head">
        <div class="row" role="group" aria-label="Topic" i18n-aria-label>
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="!topic()"
            (click)="topic.set(null)"
            i18n
          >
            All
          </button>
          @for (t of service.topics(); track t.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="topic() === t.id"
              (click)="topic.set(t.id)"
            >
              {{ t.name }}
            </button>
          }
        </div>
        <div class="row">
          <mat-form-field style="max-width: 20rem">
            <mat-label i18n>Search the answers</mat-label>
            <input
              matInput
              type="search"
              [value]="search()"
              (input)="search.set($any($event.target).value)"
            />
          </mat-form-field>
          <mat-checkbox [checked]="weakFirst()" (change)="weakFirst.set($event.checked)" i18n
            >Least helpful first</mat-checkbox
          >
          @if (canChange() && !draft()) {
            <button type="button" class="btn btn--outline btn--sm" (click)="edit(null)" i18n>
              <app-icon name="plus" [size]="16" />Add an answer
            </button>
          }
        </div>
      </div>
      <ul class="list">
        @for (r of rows(); track r.a.id) {
          <li>
            <div class="grow">
              <p class="row">
                <strong>{{ r.a.question }}</strong>
                @if (!r.a.on) {
                  <span class="tag" i18n>Hidden</span>
                }
                @if (r.a.frequent) {
                  <span class="tag" i18n>Frequently asked</span>
                }
                @if (r.weak) {
                  <span class="tag tag--wait" i18n>Improve this</span>
                }
              </p>
              <p class="answer">{{ r.a.answer }}</p>
              <p class="small muted" i18n>
                {{ r.topic | term }}, {{ r.a.group }}. {{ r.votes }}. Changed
                {{ r.a.updatedAt | date: 'd MMM y' }} by {{ r.a.updatedBy }}
              </p>
              @if (canChange()) {
                <div class="row tools">
                  <button type="button" class="btn btn--text btn--sm" (click)="edit(r.a)" i18n>
                    Edit<span class="sr-only"> {{ r.a.question }}</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn--text btn--sm"
                    (click)="service.showArticle(r.a, !r.a.on)"
                  >
                    {{ r.a.on ? texts.hide : texts.show
                    }}<span class="sr-only"> {{ r.a.question }}</span>
                  </button>
                  <button type="button" class="btn btn--danger btn--sm" (click)="remove(r.a)" i18n>
                    Delete<span class="sr-only"> {{ r.a.question }}</span>
                  </button>
                </div>
              }
            </div>
          </li>
        } @empty {
          <li class="empty" i18n>No answers match.</li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1fr);
    }
    .answer {
      max-width: 70ch;
      white-space: pre-line;
    }
    .tools {
      margin: 0.25rem 0 0 -0.75rem;
      gap: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpAnswersComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    editAnswer: $localize`Edit answer`,
    newAnswer: $localize`New answer`,
    hide: $localize`Hide`,
    show: $localize`Show`,
  };

  protected readonly service = inject(HelpService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('help'));
  protected readonly topic = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly weakFirst = signal(false);
  protected readonly draft = signal<HelpArticle | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly groups = computed(
    () => this.service.topics().find((t) => t.id === this.draft()?.topicId)?.groups ?? [],
  );

  protected readonly rows = computed(() => {
    const words = this.search().trim().toLowerCase();
    const list = this.service
      .articles()
      .filter(
        (a) =>
          (!this.topic() || a.topicId === this.topic()) &&
          `${a.question} ${a.answer}`.toLowerCase().includes(words),
      )
      .map((a) => {
        const all = a.yes + a.no;
        const share = all ? a.yes / all : null;
        return {
          a,
          share,
          topic: this.service.topics().find((t) => t.id === a.topicId)?.name ?? '',
          weak: all >= ENOUGH && share! < 0.7,
          votes: all
            ? $localize`Helpful for ${Math.round(share! * 100)}:share:% of ${all.toLocaleString('en-IN')}:all:`
            : $localize`No votes yet`,
        };
      });
    return this.weakFirst() ? list.sort((x, y) => (x.share ?? 2) - (y.share ?? 2)) : list;
  });

  private readonly form = viewChild<ElementRef<HTMLElement>>('form');

  constructor() {
    // The form is above the list, so bring it into view when an answer far down is opened.
    effect(() => this.form()?.nativeElement.scrollIntoView({ block: 'center' }));
  }

  protected edit(a: HelpArticle | null): void {
    this.problem.set(null);
    this.draft.set(a ?? this.service.newArticle(this.topic() ?? undefined));
  }

  protected patch(change: Partial<HelpArticle>): void {
    this.problem.set(null);
    this.draft.update((d) => d && { ...d, ...change });
  }

  protected setTopic(topicId: string): void {
    this.patch({ topicId, group: this.service.newArticle(topicId).group });
  }

  protected save(): void {
    this.problem.set(this.service.saveArticle(this.draft()!));
    if (this.problem()) return;
    this.draft.set(null);
    this.toast.show($localize`Answer saved`);
  }

  protected async remove(a: HelpArticle): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Delete “${a.question}:question:”?`,
      body: $localize`The answer and its votes are gone for good. You can hide it instead.`,
      action: $localize`Delete answer`,
      danger: true,
    });
    if (!ok) return;
    this.service.removeArticle(a);
    if (this.draft()?.id === a.id) this.draft.set(null);
    this.toast.show($localize`Answer deleted`);
  }
}
