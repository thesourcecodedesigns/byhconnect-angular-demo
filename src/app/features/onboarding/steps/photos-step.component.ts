import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

import { PHOTO_GROUPS, PHOTO_LIBRARY, ROOM_PLANS, isPlan } from '../../../core/data/reference.data';
import { newId } from '../../../core/ids';
import type { Photo, PhotoCategory, Property } from '../../../core/models';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';
import { shrinkPhoto } from './shrink-photo';
import { TermPipe } from '../../../ui/term.pipe';

/** Room plans go last, so that a drawing is never the cover. */
const plansLast = (list: Photo[]): Photo[] => [
  ...list.filter((p) => !isPlan(p)),
  ...list.filter(isPlan),
];

@Component({
  selector: 'app-photos-step',
  imports: [TermPipe, IconComponent],
  providers: [{ provide: ListingStep, useExisting: PhotosStepComponent }],
  templateUrl: './photos-step.component.html',
  styleUrl: './photos-step.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotosStepComponent extends ListingStep implements OnInit {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    photo: (category: unknown, i: unknown) => $localize`${category}:category: photo ${i}:i:`,
    groupOfPhoto: (i: unknown) => $localize`Group of photo ${i}:i:`,
    roomShownInPhoto: (i: unknown) => $localize`Room shown in photo ${i}:i:`,
    movePhotoEarlier: (i: unknown) => $localize`Move photo ${i}:i: earlier`,
    movePhotoLater: (i: unknown) => $localize`Move photo ${i}:i: later`,
    removePhoto: (i: unknown) => $localize`Remove photo ${i}:i:`,
    addSamplePhoto: (i: unknown) => $localize`Add sample photo ${i}:i:`,
  };

  readonly property = input.required<Property>();
  private readonly toast = inject(ToastService);

  protected readonly isPlan = isPlan;
  /** The groups of this kind of property. A group from an older listing stays on its photo. */
  protected readonly groups = computed(() => PHOTO_GROUPS[this.property().kind]);
  protected readonly rooms = computed(() =>
    this.property().kind === 'stay' ? this.property().roomTypes : [],
  );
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
    const category = ROOM_PLANS.includes(src) ? 'Room plan' : this.groups()[0];
    this.photos.update((list) => plansLast([...list, { id: newId('photo'), src, category }]));
  }

  protected async upload(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const files = Array.from(field.files ?? []);
    field.value = '';
    for (const file of files) {
      try {
        this.add(await shrinkPhoto(file));
      } catch {
        this.toast.show(
          $localize`${file.name}:name: could not be read. Use a JPG, PNG or WebP photo.`,
        );
      }
    }
  }

  protected setCategory(id: string, category: PhotoCategory): void {
    this.photos.update((list) =>
      plansLast(list.map((p) => (p.id === id ? { ...p, category } : p))),
    );
  }

  /** An empty room means the photo shows the property as a whole. */
  protected setRoom(id: string, room: string): void {
    this.photos.update((list) =>
      list.map((p) => {
        if (p.id !== id) return p;
        const { roomTypeId: _roomTypeId, ...photo } = p;
        return room ? { ...photo, roomTypeId: room } : photo;
      }),
    );
  }

  /** Photos and room plans each keep to their own part of the list. */
  protected canMove(index: number, to: number): boolean {
    const list = this.photos();
    return !!list[to] && isPlan(list[to]) === isPlan(list[index]);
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
