import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { countOf } from '../../../core/data/app-settings';
import type { HelpTopic, SupportContact } from '../../../core/models';
import { HelpService } from '../../../core/services/help.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';

const CONTACT: { key: keyof SupportContact; label: string; type: string }[] = [
  { key: 'phone', label: 'Support phone', type: 'tel' },
  { key: 'phoneHours', label: 'When it is answered', type: 'text' },
  { key: 'email', label: 'Support email', type: 'email' },
  { key: 'emailReply', label: 'How fast you reply', type: 'text' },
];

/** The topics that group the answers, and how guests reach support. */
@Component({
  selector: 'app-help-topics',
  imports: [IconComponent, MatFormFieldModule, MatInputModule],
  template: `
    <form class="panel" (submit)="$event.preventDefault(); saveContact()">
      <h2>Contact support</h2>
      <div class="form-grid">
        @for (f of fields; track f.key) {
          <mat-form-field>
            <mat-label>{{ f.label }}</mat-label>
            <input
              matInput
              maxlength="80"
              autocomplete="off"
              [type]="f.type"
              [readonly]="!canChange()"
              [value]="contact()[f.key]"
              (input)="setContact(f.key, $any($event.target).value)"
            />
          </mat-form-field>
        }
      </div>
      @if (contactProblem(); as why) {
        <p class="notice notice--bad" role="alert">
          <app-icon name="circle-alert" /><span>{{ why }}</span>
        </p>
      }
      @if (canChange()) {
        <div>
          <button type="submit" class="btn" [disabled]="!contactChanged() || !!contactProblem()">
            Save contact
          </button>
        </div>
      }
    </form>
    @if (draft(); as d) {
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <h2>{{ d.id ? 'Edit topic' : 'New topic' }}</h2>
        <mat-form-field>
          <mat-label>Name</mat-label>
          <input
            matInput
            maxlength="40"
            autocomplete="off"
            [value]="d.name"
            (input)="patch({ name: $any($event.target).value })"
          />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Groups, one on each line</mat-label>
          <textarea
            matInput
            rows="4"
            maxlength="400"
            [value]="groups()"
            (input)="setGroups($any($event.target).value)"
          ></textarea>
        </mat-form-field>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        <div class="row">
          <button type="submit" class="btn">Save topic</button>
          <button type="button" class="btn btn--text" (click)="draft.set(null)">Cancel</button>
        </div>
      </form>
    }
    <section class="panel panel--flush">
      <div class="panel-head">
        <h2>Topics</h2>
        @if (canChange() && !draft()) {
          <button type="button" class="btn btn--outline btn--sm" (click)="edit(null)">
            <app-icon name="plus" [size]="16" />Add a topic
          </button>
        }
      </div>
      <ul class="list">
        @for (t of service.topics(); track t.id) {
          <li>
            <div class="grow">
              <strong>{{ t.name }}</strong>
              <p class="small muted">{{ t.groups.join(', ') }}</p>
              <p class="small muted">{{ count(service.count(t.id), 'answer') }}</p>
            </div>
            @if (canChange()) {
              <button type="button" class="btn btn--text btn--sm" (click)="edit(t)">
                Edit<span class="sr-only"> {{ t.name }}</span>
              </button>
              @if (!service.count(t.id)) {
                <button type="button" class="btn btn--danger btn--sm" (click)="remove(t)">
                  Delete<span class="sr-only"> {{ t.name }}</span>
                </button>
              }
            }
          </li>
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
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpTopicsComponent {
  protected readonly service = inject(HelpService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly fields = CONTACT;
  protected readonly count = countOf;
  protected readonly canChange = computed(() => this.session.can('help'));

  protected readonly contact = signal<SupportContact>({ ...this.service.contact() });
  protected readonly contactProblem = computed(() => this.service.contactProblem(this.contact()));
  protected readonly contactChanged = computed(() =>
    CONTACT.some((f) => this.contact()[f.key].trim() !== this.service.contact()[f.key]),
  );

  protected readonly draft = signal<HelpTopic | null>(null);
  /** As typed, so that an empty line does not vanish while writing. */
  protected readonly groups = signal('');
  protected readonly problem = signal<string | null>(null);

  protected setContact(key: keyof SupportContact, value: string): void {
    this.contact.update((c) => ({ ...c, [key]: value }));
  }

  protected saveContact(): void {
    if (!this.contactChanged()) return;
    this.toast.show(this.service.saveContact(this.contact()) ?? 'Saved');
  }

  protected edit(t: HelpTopic | null): void {
    this.problem.set(null);
    this.draft.set(t ?? { id: '', name: '', groups: [] });
    this.groups.set((t?.groups ?? []).join('\n'));
  }

  protected patch(change: Partial<HelpTopic>): void {
    this.problem.set(null);
    this.draft.update((d) => d && { ...d, ...change });
  }

  protected setGroups(text: string): void {
    this.groups.set(text);
    this.patch({
      groups: text
        .split('\n')
        .map((g) => g.trim())
        .filter(Boolean),
    });
  }

  protected save(): void {
    this.problem.set(this.service.saveTopic(this.draft()!));
    if (this.problem()) return;
    this.draft.set(null);
    this.toast.show('Topic saved');
  }

  protected remove(t: HelpTopic): void {
    if (this.draft()?.id === t.id) this.draft.set(null);
    this.toast.show(this.service.removeTopic(t) ?? 'Topic deleted');
  }
}
