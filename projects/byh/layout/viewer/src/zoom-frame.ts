import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { layoutText } from '@byh/layout';

import { VIEWER_ENGLISH } from './english';

/** The smallest size in pixels that is easy enough to tap. WCAG 2.2 asks for this too. */
const TAP_SIZE = 24;
/** Zooming stops when the smallest item is this large. */
const LARGE = 48;
const STEP = 1.5;

interface Point {
  x: number;
  y: number;
}

/**
 * Lets people zoom a drawing whose items are too small to tap. The frame keeps its size, and the drawing scrolls
 * inside it. While everything is large enough, it adds nothing to the page.
 */
@Component({
  selector: 'byh-zoom-frame',
  template: `
    @if (offered()) {
      <div class="bar" role="group" [attr.aria-label]="text.zoom">
        <button
          type="button"
          [attr.aria-label]="text.zoomOut"
          [attr.aria-disabled]="zoom() <= 1"
          (click)="by(1 / step)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
        <button
          type="button"
          [attr.aria-label]="text.zoomIn"
          [attr.aria-disabled]="zoom() >= most()"
          (click)="by(step)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
        </button>
        <button type="button" [attr.aria-disabled]="zoom() <= 1" (click)="to(1)">
          {{ text.fit }}
        </button>
      </div>
    }
    <div
      #frame
      class="frame"
      [class.offered]="offered()"
      [class.zoomed]="zoom() > 1"
      [style.aspect-ratio]="zoom() > 1 ? ratio() : null"
    >
      <div [style.width.%]="zoom() * 100"><ng-content /></div>
    </div>
  `,
  styleUrl: './zoom-frame.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoomFrame {
  /** Width divided by height of the drawing. */
  readonly ratio = input.required<number>();
  /** The size of the smallest item, as a part of the width of the drawing. */
  readonly smallest = input.required<number>();
  /** Zoom goes back to the whole drawing when this changes. */
  readonly shows = input.required<string>();
  /** Two fingers are on the drawing, so it is not a drag. */
  readonly pinched = output<void>();

  private readonly injector = inject(Injector);
  protected readonly text = layoutText('viewer', VIEWER_ENGLISH);
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly width = signal(0);
  protected readonly step = STEP;

  /** How large the smallest item is without zoom. */
  private readonly size = computed(() => this.width() * this.smallest());
  protected readonly offered = computed(() => this.size() > 0 && this.size() < TAP_SIZE);
  protected readonly most = computed(() => LARGE / this.size());
  private readonly wanted = linkedSignal({ source: this.shows, computation: () => 1 });
  /** A wider window can make everything large enough again. */
  protected readonly zoom = computed(() =>
    this.offered() ? Math.min(this.wanted(), this.most()) : 1,
  );

  private pinch: { distance: number; zoom: number } | null = null;

  constructor() {
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const frame = this.frame().nativeElement;
      const { ResizeObserver } = frame.ownerDocument.defaultView!;
      if (ResizeObserver) {
        // The outer width, so that a scrollbar of the frame does not count.
        const observer = new ResizeObserver(() => this.width.set(frame.offsetWidth));
        observer.observe(frame);
        destroyed.onDestroy(() => observer.disconnect());
      }
      // These must be able to stop the browser from zooming the page.
      const active = { passive: false };
      frame.addEventListener('touchstart', (e) => this.startPinch(e), active);
      frame.addEventListener('touchmove', (e) => this.movePinch(e), active);
      frame.addEventListener('touchend', () => (this.pinch = null));
      frame.addEventListener('touchcancel', () => (this.pinch = null));
      frame.addEventListener('wheel', (e) => this.wheel(e), active);
    });
  }

  protected by(factor: number): void {
    this.to(this.zoom() * factor);
  }

  /** Zooms, and keeps what is at this place in the window where it is. Without a place, that is the middle. */
  protected to(zoom: number, at?: Point): void {
    const frame = this.frame().nativeElement;
    const box = frame.getBoundingClientRect();
    const x = at ? at.x - box.x : box.width / 2;
    const y = at ? at.y - box.y : box.height / 2;
    const left = (frame.scrollLeft + x) / frame.scrollWidth;
    const top = (frame.scrollTop + y) / frame.scrollHeight;
    // Steps back do not always end at exactly 1.
    this.wanted.set(zoom < 1.05 ? 1 : Math.min(zoom, this.most()));
    const write = () => {
      frame.scrollLeft = left * frame.scrollWidth - x;
      frame.scrollTop = top * frame.scrollHeight - y;
    };
    afterNextRender({ write }, { injector: this.injector });
  }

  private startPinch(event: TouchEvent): void {
    if (event.touches.length !== 2 || !this.offered()) return;
    this.hold(event);
    this.pinch = { distance: this.fingers(event).distance, zoom: this.zoom() };
    this.pinched.emit();
  }

  private movePinch(event: TouchEvent): void {
    if (!this.pinch || event.touches.length !== 2) return;
    this.hold(event);
    const { distance, middle } = this.fingers(event);
    this.to((this.pinch.zoom * distance) / this.pinch.distance, middle);
  }

  /** A scroll that has begun cannot be stopped any more. */
  private hold(event: TouchEvent): void {
    if (event.cancelable) event.preventDefault();
  }

  private fingers({ touches: [a, b] }: TouchEvent): { distance: number; middle: Point } {
    return {
      distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
      middle: { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 },
    };
  }

  /** A pinch on a touchpad arrives as a wheel with Ctrl. */
  private wheel(event: WheelEvent): void {
    if (!event.ctrlKey || !this.offered()) return;
    event.preventDefault();
    const lines = event.deltaMode ? 16 : 1;
    const delta = Math.max(-50, Math.min(50, event.deltaY * lines));
    this.to(this.zoom() * Math.exp(-delta / 100), { x: event.clientX, y: event.clientY });
  }
}
