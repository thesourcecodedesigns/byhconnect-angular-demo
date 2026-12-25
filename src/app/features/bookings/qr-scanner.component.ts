import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { IconComponent } from '../../ui/icon.component';

/** Large enough to read a code held at arm's length, small enough to read several times a second. */
const VIDEO_SIZE = 800;
const PHOTO_SIZE = 1600;
const EVERY_MS = 150;

type Reader = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null;

/** Reads QR codes with the camera, or from a photo when there is no camera. */
@Component({
  selector: 'app-qr-scanner',
  imports: [IconComponent],
  template: `
    <div class="view" [hidden]="state() === 'off'">
      <video #video muted playsinline aria-label="Camera" i18n-aria-label></video>
      <div class="frame" aria-hidden="true"></div>
    </div>
    <p class="small muted" role="status">
      {{ state() === 'on' ? texts.holdTheGuestsQr : '' }}
    </p>
    @if (problem(); as why) {
      <p class="notice notice--wait" role="alert">
        <app-icon name="triangle-alert" /><span>{{ why }}</span>
      </p>
    }
    <div class="row">
      @if (state() === 'off') {
        <button type="button" class="btn btn--accent" (click)="start()" i18n>
          <app-icon name="scan-line" />Scan a QR code
        </button>
      } @else {
        <button type="button" class="btn btn--outline" (click)="stop()" i18n>Stop scanning</button>
      }
      <label class="btn btn--text file">
        <app-icon name="image" /><ng-container i18n>Use a photo</ng-container>
        <input class="sr-only" type="file" accept="image/*" (change)="readPhoto($event)" />
      </label>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.75rem;
    }
    .view {
      position: relative;
      max-width: 26rem;
      overflow: hidden;
      border-radius: var(--byh-radius-lg);
      background: #000;
    }
    .view[hidden] {
      display: none;
    }
    video {
      display: block;
      width: 100%;
      aspect-ratio: 4 / 3;
      object-fit: cover;
    }
    .frame {
      position: absolute;
      inset: 12% 50% 12% auto;
      aspect-ratio: 1;
      transform: translateX(50%);
      border: 3px solid #fff;
      border-radius: var(--byh-radius-md);
      box-shadow: 0 0 0 100vmax rgb(0 0 0 / 35%);
    }
    [role='status']:empty {
      display: none;
    }
    .file:focus-within {
      outline: 2px solid var(--byh-bg-dark);
      outline-offset: 2px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrScannerComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    holdTheGuestsQr: $localize`Hold the guest’s QR code inside the frame.`,
  };

  /** The text in a QR code. The camera stops after each one, so nothing is read twice. */
  readonly read = output<string>();
  /** The camera is opening for the next guest. */
  readonly started = output();

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  protected readonly state = signal<'off' | 'starting' | 'on'>('off');
  protected readonly problem = signal<string | null>(null);

  private stream: MediaStream | null = null;
  private timer = 0;
  /** Goes up on every start and stop, so a camera that opens too late is closed again. */
  private run = 0;
  private readonly canvas = document.createElement('canvas');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected async start(): Promise<void> {
    const run = ++this.run;
    this.problem.set(null);
    this.state.set('starting');
    this.started.emit();
    try {
      const reader = await this.reader();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } },
      });
      if (run !== this.run) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const video = this.video().nativeElement;
      video.srcObject = stream;
      await video.play();
      if (run !== this.run) return;
      this.state.set('on');
      this.look(reader);
    } catch (error) {
      if (run !== this.run) return;
      this.stop();
      this.problem.set(
        (error as DOMException).name === 'NotAllowedError'
          ? $localize`The camera is blocked. Allow it in the browser’s settings for this site, or type the code.`
          : $localize`No camera can be opened here. Use a photo of the code, or type the code.`,
      );
    }
  }

  protected stop(): void {
    this.run++;
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.state.set('off');
  }

  protected async readPhoto(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    this.stop();
    this.problem.set(null);
    try {
      const reader = await this.reader();
      const photo = await createImageBitmap(file);
      const text = this.find(reader, photo, photo.width, photo.height, PHOTO_SIZE);
      photo.close();
      if (text) this.read.emit(text);
      else this.problem.set($localize`There is no QR code in this photo that can be read.`);
    } catch {
      this.problem.set($localize`This photo cannot be opened. Use a JPG, PNG or WebP photo.`);
    }
  }

  private look(reader: Reader): void {
    const video = this.video().nativeElement;
    const text =
      video.readyState >= video.HAVE_CURRENT_DATA
        ? this.find(reader, video, video.videoWidth, video.videoHeight, VIDEO_SIZE)
        : null;
    if (text) {
      this.stop();
      this.read.emit(text);
      return;
    }
    this.timer = window.setTimeout(() => this.look(reader), EVERY_MS);
  }

  private find(
    reader: Reader,
    source: CanvasImageSource,
    width: number,
    height: number,
    size: number,
  ): string | null {
    const scale = Math.min(1, size / Math.max(width, height));
    const w = (this.canvas.width = Math.max(1, Math.round(width * scale)));
    const h = (this.canvas.height = Math.max(1, Math.round(height * scale)));
    const context = this.canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(source, 0, 0, w, h);
    return reader(context.getImageData(0, 0, w, h).data, w, h)?.data || null;
  }

  /** Loaded on the first scan, because most visits to this page do not need it. */
  private async reader(): Promise<Reader> {
    return (await import('jsqr')).default;
  }
}
