import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { encode } from 'uqr';

/** Draws a QR code. It is always dark on white, because scanners need that in dark mode too. */
@Component({
  selector: 'app-qr-code',
  template: `
    <svg
      role="img"
      shape-rendering="crispEdges"
      [attr.aria-label]="label()"
      [attr.viewBox]="'0 0 ' + code().size + ' ' + code().size"
    >
      <path fill="#fff" [attr.d]="'M0 0h' + code().size + 'v' + code().size + 'H0z'" />
      <path fill="#000" [attr.d]="path()" />
    </svg>
  `,
  styles: `
    svg {
      display: block;
      width: min(100%, 11rem);
      border-radius: var(--byh-radius-sm);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrCodeComponent {
  readonly text = input.required<string>();
  readonly label = input.required<string>();

  protected readonly code = computed(() => encode(this.text(), { ecc: 'M', border: 3 }));
  protected readonly path = computed(() =>
    this.code()
      .data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
      .join(''),
  );
}
