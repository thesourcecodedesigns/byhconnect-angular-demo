import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { countOf } from '../../../core/data/app-settings';
import { HOME_TABS, ruleInfo, ruleText } from '../../../core/data/search-rules';
import type { CategoryTile, HomeTab, SearchRule } from '../../../core/models';
import { HomepageService } from '../../../core/services/homepage.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';
import type { IconName } from '../../../ui/icons';
import { OrderButtonsComponent } from './order-buttons.component';
import { RuleFieldsComponent } from './rule-fields.component';

const TILE_ICONS: { icon: IconName; name: string }[] = [
  { icon: 'map-pin', name: 'Map pin' },
  { icon: 'image', name: 'Picture' },
  { icon: 'star', name: 'Star' },
  { icon: 'sparkles', name: 'Sparkles' },
  { icon: 'heart', name: 'Heart' },
  { icon: 'house', name: 'House' },
  { icon: 'hotel', name: 'Hotel' },
  { icon: 'bed-double', name: 'Bed' },
  { icon: 'trees', name: 'Trees' },
  { icon: 'palmtree', name: 'Palm tree' },
  { icon: 'monitor', name: 'Screen' },
  { icon: 'utensils', name: 'Cutlery' },
  { icon: 'coffee', name: 'Cup' },
  { icon: 'wine', name: 'Wine glass' },
  { icon: 'layout-grid', name: 'Grid' },
  { icon: 'clock', name: 'Clock' },
  { icon: 'landmark', name: 'Hall' },
  { icon: 'building-2', name: 'Building' },
  { icon: 'presentation', name: 'Presentation' },
  { icon: 'users', name: 'People' },
  { icon: 'megaphone', name: 'Megaphone' },
  { icon: 'key-round', name: 'Key' },
];

/** The tiles under Rooms, Dineout and Halls on the first screen of the guest app. */
@Component({
  selector: 'app-tile-settings',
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
    @if (draft(); as d) {
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <h2>{{ d.id ? 'Edit tile' : 'New tile' }}</h2>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Name</mat-label>
            <input
              matInput
              maxlength="20"
              autocomplete="off"
              [value]="d.label"
              (input)="patch({ label: $any($event.target).value })"
            />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Picture</mat-label>
            <mat-select [value]="d.icon" (valueChange)="patch({ icon: $event })">
              @for (i of icons; track i.icon) {
                <mat-option [value]="i.icon">{{ i.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Opens results for</mat-label>
            <mat-select [value]="d.opens" (valueChange)="open($event)">
              @for (t of tabs; track t.id) {
                <mat-option [value]="t.id">{{ t.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <app-rule-fields [rule]="d.rule" [tab]="d.opens" (changed)="patch({ rule: $event })" />
        </div>
        <p class="small muted" aria-live="polite">
          Finds {{ count(service.found(d.rule, d.opens), 'live listing') }} now.
        </p>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        <div class="row">
          <button type="submit" class="btn">{{ d.id ? 'Save tile' : 'Add tile' }}</button>
          <button type="button" class="btn btn--text" (click)="draft.set(null)">Cancel</button>
        </div>
      </form>
    }
    <section class="panel panel--flush">
      <div class="panel-head">
        <div>
          <h2>Category tiles</h2>
          <p class="small muted">Shortcuts on the first screen, up to 8 under each tab.</p>
        </div>
        @if (canChange() && !draft()) {
          <button type="button" class="btn btn--outline btn--sm" (click)="edit(null)">
            <app-icon name="plus" [size]="16" />Add a tile
          </button>
        }
      </div>
      <div class="row tabs" role="group" aria-label="Tab in the app">
        @for (t of tabs; track t.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="tab() === t.id"
            (click)="tab.set(t.id)"
          >
            {{ t.label }}
          </button>
        }
      </div>
      <ul class="list">
        @for (r of rows(); track r.t.id; let first = $first, last = $last) {
          <li>
            <app-icon [name]="r.t.icon" />
            <div class="grow">
              <strong>{{ r.t.label }}</strong>
              <p class="small muted">{{ r.text }}. {{ count(r.found, 'live listing') }}</p>
              @if (r.t.on && !r.found) {
                <p class="small warn">Guests who tap it find nothing.</p>
              }
              @if (canChange()) {
                <div class="row tools">
                  <button type="button" class="btn btn--text btn--sm" (click)="edit(r.t)">
                    Edit<span class="sr-only"> {{ r.t.label }}</span>
                  </button>
                  <button type="button" class="btn btn--danger btn--sm" (click)="remove(r.t)">
                    Delete<span class="sr-only"> {{ r.t.label }}</span>
                  </button>
                </div>
              }
            </div>
            <mat-slide-toggle
              [checked]="r.t.on"
              [disabled]="!canChange()"
              [aria-label]="'Show ' + r.t.label"
              (change)="setOn(r.t, $event.checked); $event.source.checked = isOn(r.t.id)"
              >{{ r.t.on ? 'On' : 'Off' }}</mat-slide-toggle
            >
            @if (canChange()) {
              <app-order-buttons
                [name]="r.t.label"
                [first]="first"
                [last]="last"
                (moved)="service.moveIn('tiles', r.t.id, $event)"
              />
            }
          </li>
        } @empty {
          <li class="empty">No tiles. Guests see only the search box here.</li>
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
    .tabs {
      padding: 0 1.25rem 0.75rem;
    }
    .tools {
      margin: 0.25rem 0 0 -0.75rem;
      gap: 0;
    }
    .warn {
      color: var(--byh-text-warning);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TileSettingsComponent {
  protected readonly service = inject(HomepageService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('homepage'));
  protected readonly tabs = HOME_TABS;
  protected readonly icons = TILE_ICONS;
  protected readonly count = countOf;
  protected readonly tab = signal<HomeTab>('stay');
  protected readonly draft = signal<CategoryTile | null>(null);
  protected readonly problem = signal<string | null>(null);

  protected readonly rows = computed(() =>
    this.service
      .tiles()
      .filter((t) => t.tab === this.tab())
      .map((t) => ({
        t,
        found: this.service.found(t.rule, t.opens),
        text:
          ruleText(t.rule) +
          (t.opens === t.tab ? '' : `, under ${HOME_TABS.find((x) => x.id === t.opens)!.label}`),
      })),
  );

  protected isOn(id: string): boolean {
    return !!this.service.tiles().find((t) => t.id === id)?.on;
  }

  protected edit(t: CategoryTile | null): void {
    this.problem.set(null);
    this.draft.set(
      t ?? {
        id: '',
        tab: this.tab(),
        label: '',
        icon: 'star',
        opens: this.tab(),
        rule: { by: 'type', value: '' },
        on: true,
      },
    );
  }

  protected patch(change: Partial<CategoryTile>): void {
    this.problem.set(null);
    this.draft.update((d) => d && { ...d, ...change });
  }

  /** A rule of one tab, such as a restaurant style, means nothing in another. */
  protected open(opens: HomeTab): void {
    const { rule } = this.draft()!;
    const { tabs, value } = ruleInfo(rule.by);
    const keep = !value && (!tabs || tabs.includes(opens));
    const next: SearchRule = keep ? rule : { by: 'type', value: '' };
    this.patch({ opens, rule: next });
  }

  protected save(): void {
    const d = this.draft()!;
    this.problem.set(this.service.saveTile(d));
    if (this.problem()) return;
    this.tab.set(d.tab);
    this.draft.set(null);
    this.toast.show(d.id ? 'Tile saved' : 'Tile added');
  }

  protected setOn(t: CategoryTile, on: boolean): void {
    this.toast.show(
      this.service.saveTile({ ...t, on }) ?? `${t.label} is ${on ? 'on' : 'off'} the first screen`,
    );
  }

  protected async remove(t: CategoryTile): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete the tile “${t.label}”?`,
      body: 'It leaves the first screen at once. To bring it back later, switch it off instead.',
      action: 'Delete tile',
      danger: true,
    });
    if (!ok) return;
    this.service.removeFrom('tiles', t.id, t.label);
    if (this.draft()?.id === t.id) this.draft.set(null);
    this.toast.show('Tile deleted');
  }
}
