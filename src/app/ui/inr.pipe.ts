import { Pipe, type PipeTransform } from '@angular/core';

const format = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const inr = (amount: number): string => format.format(amount);

/** Whole rupees with Indian grouping, for example ₹1,24,000. */
@Pipe({ name: 'inr' })
export class InrPipe implements PipeTransform {
  transform(amount: number): string {
    return inr(amount);
  }
}
