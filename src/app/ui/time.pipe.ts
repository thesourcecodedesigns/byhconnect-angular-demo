import { Pipe, type PipeTransform } from '@angular/core';

/** Shows a stored `HH:mm` time the way guests see it, for example 7:30 PM. */
@Pipe({ name: 'clock' })
export class ClockPipe implements PipeTransform {
  transform(time: string | null): string {
    if (!time) return '';
    const [h, m] = time.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
}
