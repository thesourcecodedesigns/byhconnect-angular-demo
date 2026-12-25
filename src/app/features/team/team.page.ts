import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { ROLE_LABELS } from '../../core/data/reference.data';
import type { Member, Role } from '../../core/models';
import { SessionService } from '../../core/services/session.service';
import { TeamService } from '../../core/services/team.service';
import { ToastService } from '../../core/services/toast.service';
import { UsersService } from '../../core/services/users.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';

const ROLES: { id: Role; can: string }[] = [
  { id: 'owner', can: $localize`Everything, including the team, documents and payout account` },
  { id: 'manager', can: $localize`Listing, rates, table plans, promotions, payments and bookings` },
  { id: 'front-desk', can: $localize`Bookings, check-in, messages and closing tables` },
];

@Component({
  selector: 'app-team-page',
  imports: [
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  templateUrl: './team.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    thisProperty: $localize`this property`,
    taken: $localize`taken`,
    enterAFullEmail: $localize`Enter a full email address`,
    you: $localize` (you)`,
  };

  protected readonly session = inject(SessionService);
  protected readonly service = inject(TeamService);
  private readonly users = inject(UsersService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly labels = ROLE_LABELS;
  protected readonly roles = ROLES;
  protected readonly inviting = signal(false);
  protected readonly me = computed(() => this.session.account()?.email);

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: Validators.required }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.email,
        (c) => {
          const taken = this.users.teamProblem(String(c.value), this.session.property()?.id ?? '');
          return taken ? { taken } : null;
        },
      ],
    }),
    role: new FormControl<Role>('front-desk', { nonNullable: true }),
  });

  /** A property always keeps at least one owner. */
  protected isLastOwner(m: Member): boolean {
    return m.role === 'owner' && m.status === 'active' && this.service.activeOwners() === 1;
  }

  protected invite(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, email, role } = this.form.getRawValue();
    this.service.invite(name.trim(), email.trim().toLowerCase(), role);
    this.form.reset();
    this.inviting.set(false);
    this.toast.show($localize`${name.trim()}:name: added. The demo does not send emails.`);
  }

  protected changeRole(m: Member, role: Role): void {
    this.service.changeRole(m.id, role);
    this.toast.show($localize`${m.name}:name: is now ${ROLE_LABELS[role].toLowerCase()}:role:`);
  }

  protected async remove(m: Member): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Remove ${m.name}:name:?`,
      body: $localize`They lose access to ${this.session.property()!.name || $localize`this property`}:property: at once.`,
      action: $localize`Remove from team`,
      danger: true,
    });
    if (!ok) return;
    this.service.remove(m.id);
    this.toast.show($localize`${m.name}:name: removed`);
  }
}
