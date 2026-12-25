import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';

import { TYPE_OPTIONS, type TypeOption } from '../../core/data/reference.data';
import type { ListingChoice } from '../../core/models';
import { PropertiesService } from '../../core/services/properties.service';
import { IconComponent } from '../../ui/icon.component';

type Question = 'type' | 'space' | 'rooms' | 'elsewhere';

/** The questions before the eight listing steps. Hotels, restaurants and halls skip the ones that do not apply. */
@Component({
  selector: 'app-start-page',
  imports: [IconComponent, MatFormFieldModule, MatInputModule],
  templateUrl: './start.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StartPage {
  private readonly properties = inject(PropertiesService);
  private readonly router = inject(Router);

  protected readonly stays = TYPE_OPTIONS.filter((t) => t.kind === 'stay');
  protected readonly restaurants = TYPE_OPTIONS.filter((t) => t.kind === 'restaurant');

  protected readonly halls = TYPE_OPTIONS.filter((t) => t.kind === 'hall');

  private readonly trail = signal<Question[]>(['type']);
  protected readonly question = computed(() => this.trail().at(-1)!);
  protected readonly canGoBack = computed(() => this.trail().length > 1);
  protected readonly type = signal<TypeOption | null>(null);
  protected readonly choice = signal<ListingChoice | null>(null);
  protected readonly link = signal('');
  protected readonly listedElsewhere = signal(false);
  protected readonly linkOk = computed(() =>
    /^https:\/\/([\w-]+\.)*(airbnb|booking)\.[\w.]+\/\S+$/i.test(this.link().trim()),
  );

  protected chooseType(t: TypeOption): void {
    this.type.set(t);
    if (t.kind !== 'stay') this.create(null, '');
    else if (t.type === 'Hotel') {
      this.choice.set('grouped');
      this.go('elsewhere');
    } else this.go('space');
  }

  protected chooseSpace(entire: boolean): void {
    if (entire) {
      this.choice.set('entire');
      this.go('elsewhere');
    } else this.go('rooms');
  }

  protected chooseRooms(choice: ListingChoice): void {
    this.choice.set(choice);
    this.go('elsewhere');
  }

  protected back(): void {
    this.trail.update((t) => t.slice(0, -1));
    this.listedElsewhere.set(false);
  }

  protected create(choice: ListingChoice | null, externalLink: string): void {
    const t = this.type()!;
    const id = this.properties.create({
      type: t.type,
      kind: t.kind,
      listingChoice: choice,
      externalLink,
    });
    void this.router.navigate(['/properties', id, 'listing', 'basic']);
  }

  private go(q: Question): void {
    this.trail.update((t) => [...t, q]);
  }
}
