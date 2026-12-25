import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { countOf } from '../../core/data/app-settings';
import { daysBetween, toIsoDate, today } from '../../core/dates';
import type { Guest } from '../../core/models';
import { PrivacyService } from '../../core/services/privacy.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { TermPipe } from '../../ui/term.pipe';

/** Guests who asked to delete their account, and how long shared IDs are kept. */
@Component({
  selector: 'app-account-requests-page',
  imports: [TermPipe, DatePipe, MatFormFieldModule, MatInputModule, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Account requests</h1>
          <p i18n>Guests who asked to delete their account, and how long shared IDs are kept.</p>
        </div>
      </div>
      <section class="panel panel--flush">
        <div class="panel-head">
          <div>
            <h2 i18n>Delete an account</h2>
            <p class="small muted" i18n>
              Removes the name, mobile number, email, city, tokens, chats and support tickets.
              Bookings and amounts stay for the accounts, and reviews stay, without the name.
            </p>
          </div>
        </div>
        <ul class="list">
          @for (r of rows(); track r.guest.id) {
            <li>
              <div class="grow">
                <a class="link" [routerLink]="['/admin/guests', r.guest.id]">{{ r.guest.name }}</a>
                <p class="small muted" i18n>
                  Asked {{ r.guest.deletion!.askedAt | date: 'd MMM y' }}, {{ r.waited }}.
                  {{ r.guest.deletion!.via | term }}
                </p>
                <p class="small">
                  {{
                    r.blockers.length
                      ? texts.finishFirst(r.blockers.join(', '))
                      : texts.nothingIsOpenSo
                  }}
                </p>
              </div>
              @if (canChange()) {
                <button
                  type="button"
                  class="btn btn--danger btn--sm"
                  [disabled]="r.blockers.length > 0"
                  (click)="remove(r.guest)"
                  i18n
                >
                  Delete account<span class="sr-only"> of {{ r.guest.name }}</span>
                </button>
                <button type="button" class="btn btn--text btn--sm" (click)="keep(r.guest)" i18n>
                  Guest wants to stay<span class="sr-only">: {{ r.guest.name }}</span>
                </button>
              }
            </li>
          } @empty {
            <li class="empty" i18n>Nobody is waiting.</li>
          }
        </ul>
      </section>
      @if (service.deleted().length) {
        <section class="panel">
          <h2 i18n>Deleted</h2>
          <ul class="stack">
            @for (g of service.deleted(); track g.id) {
              <li i18n>Guest account deleted on {{ g.deletedAt | date: 'd MMM y, h:mm a' }}</li>
            }
          </ul>
        </section>
      }
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <div>
          <h2 i18n>Shared IDs</h2>
          <p class="small muted" i18n>
            Properties see the type, the last 4 digits and the name.
            {{ service.idsKept() }} bookings hold one now.
          </p>
        </div>
        <mat-form-field style="max-width: 20rem">
          <mat-label i18n>Remove after a visit</mat-label>
          <input
            matInput
            inputmode="numeric"
            maxlength="3"
            autocomplete="off"
            [readonly]="!canChange()"
            [value]="days()"
            (input)="days.set($any($event.target).value)"
          />
          <span matTextSuffix i18n>&nbsp;days</span>
        </mat-form-field>
        <p class="small" role="status">
          @if (problem(); as why) {
            {{ why }}
          } @else if (changed()) {
            {{
              would() ? texts.removesAsSoonAs(count(would(), texts.id)) : texts.removesNothingToday
            }}
          } @else {
            <ng-container i18n>IDs of older visits are already gone.</ng-container>
          }
        </p>
        @if (canChange()) {
          <div>
            <button type="submit" class="btn" [disabled]="!changed() || !!problem()" i18n>
              Save
            </button>
          </div>
        }
        <p class="small muted" i18n>
          90 days is a sample. Ask a lawyer how long hotels have to keep guest records in each
          state.
        </p>
      </form>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountRequestsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    finishFirst: (blockers: unknown) => $localize`Finish first: ${blockers}:blockers:.`,
    nothingIsOpenSo: $localize`Nothing is open, so the account can be deleted now.`,
    removesAsSoonAs: (would: unknown) => $localize`Removes ${would}:would: as soon as you save.`,
    id: $localize`ID`,
    removesNothingToday: $localize`Removes nothing today.`,
  };

  protected readonly service = inject(PrivacyService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly count = countOf;
  protected readonly canChange = computed(() => this.session.can('guests'));
  protected readonly rows = computed(() =>
    this.service.requests().map((guest) => {
      const days = daysBetween(toIsoDate(new Date(guest.deletion!.askedAt)), today());
      return {
        guest,
        blockers: this.service.blockers(guest.id),
        waited: days ? $localize`${countOf(days, $localize`day`)}:days: ago` : $localize`today`,
      };
    }),
  );

  protected readonly days = signal(String(this.service.idDays()));
  private readonly wanted = computed(() => (this.days().trim() ? Number(this.days()) : NaN));
  protected readonly problem = computed(() => this.service.idDaysProblem(this.wanted()));
  protected readonly changed = computed(() => this.wanted() !== this.service.idDays());
  protected readonly would = computed(() => this.service.wouldRemove(this.wanted()));

  protected async remove(g: Guest): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Delete ${g.name}:name:’s account?`,
      body: $localize`Their details, tokens, chats and tickets are removed for good. This cannot be undone.`,
      action: $localize`Delete account`,
      danger: true,
    });
    if (ok) this.toast.show(this.service.remove(g.id) ?? $localize`The account is deleted`);
  }

  protected keep(g: Guest): void {
    this.service.keep(g.id);
    this.toast.show($localize`${g.name}:name: keeps their account`);
  }

  protected async save(): Promise<void> {
    if (!this.changed() || this.problem()) return;
    const n = this.would();
    if (n) {
      const ok = await this.confirm.ask({
        title: $localize`Remove ${countOf(n, $localize`ID`)}:n: now?`,
        body: $localize`They belong to visits that ended before the new limit. This cannot be undone.`,
        action: $localize`Save and remove`,
        danger: true,
      });
      if (!ok) return;
    }
    this.service.setIdDays(this.wanted());
    this.toast.show($localize`Saved`);
  }
}
