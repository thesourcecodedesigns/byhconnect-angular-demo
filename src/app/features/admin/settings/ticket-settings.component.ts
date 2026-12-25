import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { ticketRules } from '../../../core/data/event-rules';
import type { TicketRules } from '../../../core/models';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';

const toNumber = (text: string): number => (text.trim() ? Number(text) : NaN);

/** Refund steps and order limits for tickets. Vendors cannot choose their own. */
@Component({
  selector: 'app-ticket-settings',
  imports: [IconComponent, MatFormFieldModule, MatInputModule],
  template: `
    <form class="panel" (submit)="$event.preventDefault(); save()">
      <div>
        <h2 i18n>Ticket rules</h2>
        <p class="small muted" i18n>
          The same for every movie theatre, seminar hall, stadium and event.
        </p>
      </div>
      @for (g of groups; track g.title) {
        <h3>{{ g.title }}</h3>
        <div class="form-grid">
          @for (f of g.fields; track f.label) {
            <mat-form-field>
              <mat-label>{{ f.label }}</mat-label>
              <input
                matInput
                inputmode="numeric"
                maxlength="3"
                autocomplete="off"
                [readonly]="!canChange()"
                [value]="f.get(start)"
                (input)="draft.set(f.set(draft(), number($any($event.target).value)))"
              />
              <span matTextSuffix>&nbsp;{{ f.unit }}</span>
            </mat-form-field>
          }
        </div>
      }
      @if (problem()) {
        <p class="notice notice--bad" role="alert">
          <app-icon name="circle-alert" /><span>{{ problem() }}</span>
        </p>
      } @else {
        <dl class="facts small">
          <dt i18n>Movies</dt>
          <dd>{{ text('cinema') }}</dd>
          <dt i18n>Events and matches</dt>
          <dd>{{ text('hall') }}</dd>
        </dl>
      }
      @if (canChange()) {
        <div>
          <button type="submit" class="btn" [disabled]="!changed() || !!problem()" i18n>
            Save ticket rules
          </button>
        </div>
      }
      <p class="small muted" i18n>
        Tickets already sold keep the refund steps they were bought with.
      </p>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketSettingsComponent {
  private readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly groups: {
    title: string;
    fields: {
      label: string;
      unit: string;
      get: (t: TicketRules) => number;
      set: (t: TicketRules, n: number) => TicketRules;
    }[];
  }[] = [
    {
      title: $localize`Refunds`,
      fields: [
        {
          label: $localize`Movies: all back until`,
          unit: $localize`hours`,
          get: (t) => t.movieHours,
          set: (t, n) => ({ ...t, movieHours: n }),
        },
        {
          label: $localize`Events, seminars and matches: all back until`,
          unit: $localize`days`,
          get: (t) => t.fullDays,
          set: (t, n) => ({ ...t, fullDays: n }),
        },
        {
          label: $localize`Then half back until`,
          unit: $localize`days`,
          get: (t) => t.halfDays,
          set: (t, n) => ({ ...t, halfDays: n }),
        },
      ],
    },
    {
      title: $localize`Seats in one order`,
      fields: (
        [
          ['cinema', $localize`Movies`],
          ['seminar', $localize`Seminars`],
          ['stadium', $localize`Matches`],
          ['hall', $localize`Events`],
        ] as const
      ).map(([kind, label]) => ({
        label,
        unit: $localize`seats`,
        get: (t: TicketRules) => t.maxSeats[kind],
        set: (t: TicketRules, n: number) => ({ ...t, maxSeats: { ...t.maxSeats, [kind]: n } }),
      })),
    },
  ];

  protected readonly number = toNumber;
  protected readonly canChange = computed(() => this.session.can('settings'));
  protected readonly start = this.service.tickets();
  protected readonly draft = signal<TicketRules>(this.start);
  protected readonly changed = computed(
    () => JSON.stringify(this.draft()) !== JSON.stringify(this.service.tickets()),
  );
  protected readonly problem = computed(() => this.service.ticketProblem(this.draft()));

  protected text(kind: 'cinema' | 'hall'): string {
    return ticketRules(kind, this.draft());
  }

  protected save(): void {
    if (!this.changed() || this.service.saveTickets(this.draft())) return;
    this.toast.show($localize`Saved. The new rules apply to orders made from now on.`);
  }
}
