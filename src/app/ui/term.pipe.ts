import { Pipe, type PipeTransform } from '@angular/core';

import { term } from '../core/data/terms';

/** Choices that are saved in English, such as "Hotel" or "Free WiFi", in the language of the app. */
@Pipe({ name: 'term' })
export class TermPipe implements PipeTransform {
  transform(value: string | readonly string[] | null | undefined): string {
    if (!value) return '';
    return typeof value === 'string' ? term(value) : value.map(term).join(', ');
  }
}
