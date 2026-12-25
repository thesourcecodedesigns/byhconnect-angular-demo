import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

import { PHOTO_LIBRARY } from '../../../core/data/reference.data';
import { newId } from '../../../core/ids';
import type { Photo, PhotoCategory, Property, PropertyKind } from '../../../core/models';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';
import { shrinkPhoto } from './shrink-photo';

const CATEGORIES: PhotoCategory[] = [
  'Exterior',
  'Rooms',
  'Bathroom',
  'Dining',
  'Food',
  'Common areas',
];

const DEFAULT_CATEGORY: Record<PropertyKind, PhotoCategory> = {
  stay: 'Rooms',
  restaurant: 'Dining',
  hall: 'Common areas',
  cinema: 'Common areas',
  seminar: 'Common areas',
};

@Component({
  selector: 'app-photos-step',
  imports: [IconComponent],
  providers: [{ provide: ListingStep, useExisting: PhotosStepComponent }],
  templateUrl: './photos-step.component.html',
  styleUrl: './photos-step.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotosStepComponent extends ListingStep implements OnInit {
  readonly property = input.required<Property>();
  private readonly toast = inject(ToastService);

  protected readonly categories = CATEGORIES;
  protected readonly photos = signal<Photo[]>([]);
  protected readonly choosing = signal(false);
  protected readonly library = computed(() => {
    const used = new Set(this.photos().map((p) => p.src));
    return PHOTO_LIBRARY[this.property().kind].filter((src) => !used.has(src));
  });

  ngOnInit(): void {
    this.photos.set(this.property().photos);
  }

  protected add(src: string): void {
    const category = DEFAULT_CATEGORY[this.property().kind];
    this.photos.update((list) => [...list, { id: newId('photo'), src, category }]);
  }

  protected async upload(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const files = Array.from(field.files ?? []);
    field.value = '';
    for (const file of files) {
      try {
        this.add(await shrinkPhoto(file));
      } catch {
        this.toast.show(`${file.name} could not be read. Use a JPG, PNG or WebP photo.`);
      }
    }
  }

  protected setCategory(id: string, category: PhotoCategory): void {
    this.photos.update((list) => list.map((p) => (p.id === id ? { ...p, category } : p)));
  }

  protected move(index: number, to: number): void {
    this.photos.update((list) => {
      const next = [...list];
      next.splice(to, 0, ...next.splice(index, 1));
      return next;
    });
  }

  protected remove(id: string): void {
    this.photos.update((list) => list.filter((p) => p.id !== id));
  }

  collect(): Partial<Property> {
    return { photos: this.photos() };
  }
}
