import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  ViewEncapsulation,
  afterNextRender,
  booleanAttribute,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Map as LeafletMap, Marker } from 'leaflet';

import { MAP_TILES } from '../core/data/map-tiles';
import { ICONS } from './icons';

/** Leaflet's own styles, from a bundle in angular.json that only pages with a map load. */
let styles: Promise<void> | undefined;
const loadStyles = (): Promise<void> =>
  (styles ??= new Promise((done) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'leaflet.css';
    link.onload = link.onerror = () => done();
    document.head.append(link);
  }));

/** A map with one pin. In a form the pin can be dragged, or put down with a click. */
@Component({
  selector: 'app-map-pin',
  template: `
    <div #box class="map-box" role="group" [attr.aria-label]="label()"></div>
    @if (failed()) {
      <p class="small muted" role="status" i18n>
        The map pictures did not load. Check your connection. The coordinates still work.
      </p>
    }
  `,
  // Leaflet builds its own elements, so the pin's styles cannot be scoped to this component.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './map-pin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapPinComponent {
  readonly lat = input.required<number>();
  readonly lng = input.required<number>();
  readonly label = input($localize`Map`);
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly zoom = input(15);
  readonly moved = output<{ lat: number; lng: number }>();

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  protected readonly failed = signal(false);
  private readonly map = signal<LeafletMap | null>(null);
  private marker?: Marker;

  constructor() {
    let gone = false;
    inject(DestroyRef).onDestroy(() => {
      gone = true;
      this.map()?.remove();
    });

    afterNextRender(async () => {
      const [leaflet] = await Promise.all([import('leaflet'), loadStyles()]);
      // Leaflet is CommonJS, so a production build has its functions on `default` only.
      const L = leaflet.default ?? leaflet;
      if (gone) return;
      const fixed = this.readonly();
      const at = this.position() ?? [0, 0];
      const map = L.map(this.box().nativeElement, {
        // The page keeps scrolling when the pointer passes over the map.
        scrollWheelZoom: false,
        zoomControl: false,
      }).setView(at, this.zoom());
      L.control
        .zoom({ zoomInTitle: $localize`Zoom in`, zoomOutTitle: $localize`Zoom out` })
        .addTo(map);
      let loaded = false;
      L.tileLayer(MAP_TILES.url, MAP_TILES)
        .on('tileload', () => {
          loaded = true;
          this.failed.set(false);
        })
        .on('tileerror', () => this.failed.set(!loaded))
        .addTo(map);
      this.marker = L.marker(at, {
        draggable: !fixed,
        keyboard: false,
        icon: L.divIcon({
          className: 'map-pin',
          html: `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS['map-pin']}</svg>`,
          iconSize: [40, 40],
          iconAnchor: [20, 37],
        }),
      }).addTo(map);
      if (!fixed) {
        this.marker.on('dragend', () => this.tell(this.marker!.getLatLng()));
        map.on('click', (e) => {
          this.marker!.setLatLng(e.latlng);
          this.tell(e.latlng);
        });
      }
      this.map.set(map);
    });

    // Follows coordinates that were typed or came from the device.
    effect(() => {
      const map = this.map();
      const at = this.position();
      if (!map || !at || !this.marker) return;
      const now = this.marker.getLatLng();
      if (Math.abs(now.lat - at[0]) < 1e-5 && Math.abs(now.lng - at[1]) < 1e-5) return;
      this.marker.setLatLng(at);
      map.setView(at);
    });
  }

  private position(): [number, number] | null {
    const [lat, lng] = [this.lat(), this.lng()];
    const ok = (n: unknown, limit: number) =>
      typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= limit;
    return ok(lat, 90) && ok(lng, 180) ? [lat, lng] : null;
  }

  private tell(at: { lat: number; lng: number }): void {
    this.moved.emit({ lat: Number(at.lat.toFixed(5)), lng: Number(at.lng.toFixed(5)) });
  }
}
