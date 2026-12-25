import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { countOf } from '../../../core/data/app-settings';
import { ruleText } from '../../../core/data/search-rules';
import type { PopularArea, QuickTag } from '../../../core/models';
import { HomepageService } from '../../../core/services/homepage.service';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';
import { OrderButtonsComponent } from './order-buttons.component';
import { RuleFieldsComponent } from './rule-fields.component';

/** The quick tags above search results, and the areas suggested before a guest types. */
@Component({
  selector: 'app-tag-settings',
  imports: [
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    OrderButtonsComponent,
    RuleFieldsComponent,
  ],
  template: `
    <section class="panel panel--flush">
      <div class="panel-head">
        <div>
          <h2>Quick tags</h2>
          <p class="small muted">Filters guests can tap above the search results.</p>
        </div>
        @if (canChange() && !tag()) {
          <button type="button" class="btn btn--outline btn--sm" (click)="editTag(null)">
            <app-icon name="plus" [size]="16" />Add a tag
          </button>
        }
      </div>
      @if (tag(); as d) {
        <form class="edit" (submit)="$event.preventDefault(); saveTag()">
          <div class="form-grid">
            <mat-form-field>
              <mat-label>Name</mat-label>
              <input
                matInput
                maxlength="24"
                autocomplete="off"
                [value]="d.label"
                (input)="patchTag({ label: $any($event.target).value })"
              />
            </mat-form-field>
            <app-rule-fields [rule]="d.rule" (changed)="patchTag({ rule: $event })" />
          </div>
          @if (tagProblem()) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ tagProblem() }}</span>
            </p>
          }
          <div class="row">
            <button type="submit" class="btn">{{ d.id ? 'Save tag' : 'Add tag' }}</button>
            <button type="button" class="btn btn--text" (click)="tag.set(null)">Cancel</button>
          </div>
        </form>
      }
      <ul class="list">
        @for (t of service.tags(); track t.id; let first = $first, last = $last) {
          <li>
            <div class="grow">
              <strong>{{ t.label }}</strong>
              <p class="small muted">
                {{ text(t.rule) }}. {{ count(service.found(t.rule, null), 'live listing') }}
              </p>
              @if (canChange()) {
                <div class="row tools">
                  <button type="button" class="btn btn--text btn--sm" (click)="editTag(t)">
                    Edit<span class="sr-only"> {{ t.label }}</span>
                  </button>
                  <button type="button" class="btn btn--danger btn--sm" (click)="removeTag(t)">
                    Delete<span class="sr-only"> {{ t.label }}</span>
                  </button>
                </div>
              }
            </div>
            <mat-slide-toggle
              [checked]="t.on"
              [disabled]="!canChange()"
              [aria-label]="'Show the tag ' + t.label"
              (change)="
                service.saveTag({ id: t.id, label: t.label, rule: t.rule, on: $event.checked })
              "
              >{{ t.on ? 'On' : 'Off' }}</mat-slide-toggle
            >
            @if (canChange()) {
              <app-order-buttons
                [name]="t.label"
                [first]="first"
                [last]="last"
                (moved)="service.moveIn('tags', t.id, $event)"
              />
            }
          </li>
        } @empty {
          <li class="empty">No quick tags.</li>
        }
      </ul>
    </section>

    <section class="panel panel--flush">
      <div class="panel-head">
        <div>
          <h2>Popular areas</h2>
          <p class="small muted">
            Shown when a guest opens the search. An area without a live listing stays hidden.
          </p>
        </div>
        @if (canChange() && !area()) {
          <button type="button" class="btn btn--outline btn--sm" (click)="editArea(null)">
            <app-icon name="plus" [size]="16" />Add an area
          </button>
        }
      </div>
      @if (area(); as d) {
        <form class="edit" (submit)="$event.preventDefault(); saveArea()">
          <div class="form-grid">
            <mat-form-field>
              <mat-label>Area</mat-label>
              <input
                matInput
                maxlength="40"
                autocomplete="off"
                [value]="d.area"
                (input)="patchArea({ area: $any($event.target).value })"
              />
              <mat-hint>As vendors write it in their address</mat-hint>
            </mat-form-field>
            <mat-form-field>
              <mat-label>City</mat-label>
              <mat-select [value]="d.city" (valueChange)="patchArea({ city: $event })">
                @for (c of cities(); track c) {
                  <mat-option [value]="c">{{ c }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
          @if (areaProblem()) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ areaProblem() }}</span>
            </p>
          }
          <div class="row">
            <button type="submit" class="btn">{{ d.id ? 'Save area' : 'Add area' }}</button>
            <button type="button" class="btn btn--text" (click)="area.set(null)">Cancel</button>
          </div>
        </form>
      }
      <ul class="list">
        @for (a of service.areas(); track a.id; let first = $first, last = $last) {
          <li>
            <div class="grow">
              <strong>{{ a.area }}</strong>
              <p class="small muted">
                {{ a.city }}. {{ count(service.inArea(a), 'live listing') }}
              </p>
              @if (canChange()) {
                <div class="row tools">
                  <button type="button" class="btn btn--text btn--sm" (click)="editArea(a)">
                    Edit<span class="sr-only"> {{ a.area }}</span>
                  </button>
                  <button type="button" class="btn btn--danger btn--sm" (click)="removeArea(a)">
                    Delete<span class="sr-only"> {{ a.area }}</span>
                  </button>
                </div>
              }
            </div>
            <mat-slide-toggle
              [checked]="a.on"
              [disabled]="!canChange()"
              [aria-label]="'Show the area ' + a.area"
              (change)="
                service.saveArea({ id: a.id, area: a.area, city: a.city, on: $event.checked })
              "
              >{{ a.on ? 'On' : 'Off' }}</mat-slide-toggle
            >
            @if (canChange()) {
              <app-order-buttons
                [name]="a.area"
                [first]="first"
                [last]="last"
                (moved)="service.moveIn('areas', a.id, $event)"
              />
            }
          </li>
        } @empty {
          <li class="empty">No popular areas.</li>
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
    .edit {
      display: grid;
      gap: 0.75rem;
      padding: 0 1.25rem 1.25rem;
    }
    .tools {
      margin: 0.25rem 0 0 -0.75rem;
      gap: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagSettingsComponent {
  protected readonly service = inject(HomepageService);
  private readonly settings = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('homepage'));
  protected readonly count = countOf;
  protected readonly text = ruleText;
  protected readonly cities = computed(() => {
    const own = this.area()?.city;
    const names = this.settings.cities().map((c) => c.name);
    return own && !names.includes(own) ? [own, ...names] : names;
  });

  protected readonly tag = signal<QuickTag | null>(null);
  protected readonly tagProblem = signal<string | null>(null);
  protected readonly area = signal<PopularArea | null>(null);
  protected readonly areaProblem = signal<string | null>(null);

  protected editTag(t: QuickTag | null): void {
    this.tagProblem.set(null);
    this.tag.set(t ?? { id: '', label: '', rule: { by: 'amenity', value: '' }, on: true });
  }

  protected patchTag(change: Partial<QuickTag>): void {
    this.tagProblem.set(null);
    this.tag.update((d) => d && { ...d, ...change });
  }

  protected saveTag(): void {
    const d = this.tag()!;
    this.tagProblem.set(this.service.saveTag(d));
    if (this.tagProblem()) return;
    this.tag.set(null);
    this.toast.show(d.id ? 'Tag saved' : 'Tag added');
  }

  protected async removeTag(t: QuickTag): Promise<void> {
    if (!(await this.sure(`the tag “${t.label}”`))) return;
    this.service.removeFrom('tags', t.id, t.label);
    if (this.tag()?.id === t.id) this.tag.set(null);
    this.toast.show('Tag deleted');
  }

  protected editArea(a: PopularArea | null): void {
    this.areaProblem.set(null);
    this.area.set(a ?? { id: '', area: '', city: '', on: true });
  }

  protected patchArea(change: Partial<PopularArea>): void {
    this.areaProblem.set(null);
    this.area.update((d) => d && { ...d, ...change });
  }

  protected saveArea(): void {
    const d = this.area()!;
    this.areaProblem.set(this.service.saveArea(d));
    if (this.areaProblem()) return;
    this.area.set(null);
    this.toast.show(d.id ? 'Area saved' : 'Area added');
  }

  protected async removeArea(a: PopularArea): Promise<void> {
    if (!(await this.sure(`the area ${a.area}`))) return;
    this.service.removeFrom('areas', a.id, a.area);
    if (this.area()?.id === a.id) this.area.set(null);
    this.toast.show('Area deleted');
  }

  private sure(what: string): Promise<string | undefined> {
    return this.confirm.ask({
      title: `Delete ${what}?`,
      body: 'Guests no longer see it. The listings do not change.',
      action: 'Delete',
      danger: true,
    });
  }
}
