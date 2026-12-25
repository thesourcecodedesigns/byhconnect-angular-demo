import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { TokensService } from '../../core/services/tokens.service';

/** One guest's tokens: the balance, what happened to them, and adding or removing some. */
@Component({
  selector: 'app-guest-tokens',
  imports: [DatePipe, MatFormFieldModule, MatInputModule],
  template: `
    @let w = wallet();
    <section class="panel">
      <h2 i18n>Tokens</h2>
      <p>
        <strong class="num">{{ w.balance }}</strong>
        {{ w.balance === 1 ? texts.token : texts.tokens }}
        @if (w.next; as n) {
          <span class="small muted" i18n
            >, {{ n.tokens }} of them until {{ n.lastDay | date: 'd MMM y' }}</span
          >
        }
      </p>
      @if (w.toScratch) {
        <p class="small">
          <ng-container i18n
            >{{ w.toScratch }} {{ w.toScratch === 1 ? texts.card : texts.cards }} to
            scratch.</ng-container
          >
          <button type="button" class="link" (click)="scratch()" i18n>Demo: scratch one</button>
        </p>
      }
      @if (lines().length) {
        <ul class="small">
          @for (l of lines(); track $index) {
            <li>
              <span
                >{{ l.text }} <span class="muted num">{{ l.at | date: 'd MMM y' }}</span></span
              >
              <span class="num strong">{{ l.tokens > 0 ? '+' : '−' }}{{ size(l.tokens) }}</span>
            </li>
          }
        </ul>
        @if (history().length > lines().length) {
          <button type="button" class="link small" (click)="all.set(true)" i18n>
            Show all {{ history().length }}
          </button>
        }
      }
      @if (session.can('tokens')) {
        <form class="stack" (submit)="$event.preventDefault()">
          <mat-form-field>
            <mat-label i18n>Tokens</mat-label>
            <input
              matInput
              #count
              inputmode="numeric"
              maxlength="5"
              autocomplete="off"
              [value]="tokens()"
              (input)="tokens.set(count.value)"
            />
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Reason</mat-label>
            <input
              matInput
              #why
              maxlength="120"
              autocomplete="off"
              [value]="reason()"
              (input)="reason.set(why.value)"
            />
          </mat-form-field>
          <div class="row">
            <button
              type="button"
              class="btn btn--outline btn--sm"
              [disabled]="!ready()"
              (click)="adjust(1)"
              i18n
            >
              Add tokens
            </button>
            <button
              type="button"
              class="btn btn--text btn--sm"
              [disabled]="!ready()"
              (click)="adjust(-1)"
              i18n
            >
              Remove tokens
            </button>
          </div>
        </form>
      }
    </section>
  `,
  styles: `
    ul {
      display: grid;
      gap: 0.5rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestTokensComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    token: $localize`token`,
    tokens: $localize`tokens`,
    card: $localize`card`,
    cards: $localize`cards`,
  };

  readonly guestId = input.required<string>();
  protected readonly session = inject(SessionService);
  private readonly service = inject(TokensService);
  private readonly toast = inject(ToastService);

  protected readonly wallet = computed(() => this.service.wallet(this.guestId()));
  protected readonly history = computed(() => this.service.history(this.guestId()));
  protected readonly all = signal(false);
  protected readonly lines = computed(() => this.history().slice(0, this.all() ? undefined : 5));
  protected readonly size = Math.abs;
  protected readonly tokens = signal('');
  protected readonly reason = signal('');
  protected readonly ready = computed(() => !!this.tokens().trim() && !!this.reason().trim());

  protected scratch(): void {
    const [card] = this.service.cards(this.guestId());
    if (card) this.toast.show($localize`${this.service.scratch(card.id)}:id: tokens won`);
  }

  protected adjust(sign: 1 | -1): void {
    const n = Number(this.tokens());
    const problem = this.service.adjust(this.guestId(), n > 0 ? sign * n : NaN, this.reason());
    if (!problem) {
      this.tokens.set('');
      this.reason.set('');
    }
    this.toast.show(problem ?? (sign > 0 ? $localize`Tokens added` : $localize`Tokens removed`));
  }
}
