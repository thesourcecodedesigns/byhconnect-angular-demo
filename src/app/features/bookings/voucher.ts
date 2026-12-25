import { renderSVG } from 'uqr';

import { billOf } from '../../core/data/bill';
import { qrText } from '../../core/data/gate';
import { tokensOff } from '../../core/data/price';
import type { Booking, Property } from '../../core/models';
import { KIND_TEXT, bookingWhen } from '../../ui/booking-text';
import { inr } from '../../ui/inr.pipe';
import { saveFile } from '../../ui/save-file';

const escape = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

/** The same sums the guest, the property and Book Your Hour see on screen. */
const priceRows = (b: Booking): [string, string][] => {
  const { price } = b;
  const bill = billOf(b);
  const rows: [string, string | 0 | null | undefined][] = [
    [b.kind === 'table' ? 'Table hold' : 'Price', inr(price.base)],
    [price.promotion?.name ?? '', price.promotion?.off && `−${inr(price.promotion.off)}`],
    [`Tax (${price.taxRate}%)`, price.tax && inr(price.tax)],
    ...b.drinks.map((d): [string, string] => [
      `${d.name} × ${d.quantity}`,
      inr(d.price * d.quantity),
    ]),
    ['Pay-now discount', price.payNow?.off && `−${inr(price.payNow.off)}`],
    [`Coupon ${price.coupon?.code}`, price.coupon && `−${inr(price.coupon.off)}`],
    ['Tokens', price.tokens && `−${inr(tokensOff(price))}`],
    ['Total', b.kind === 'table' ? null : inr(b.amount)],
    ['Paid', inr(bill.inApp + bill.atVenue)],
    ['Still to pay', bill.pending === null ? 'The food bill' : inr(bill.pending)],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
};

/** Builds a printable voucher. Every value is escaped because guest and property names are free text. */
export const voucherHtml = (b: Booking, unit: string, p: Property): string => {
  const rows: [string, string][] = [
    ['Booking code', b.code],
    ['Guest', `${b.guestName}, ${b.guests} ${b.guests === 1 ? 'guest' : 'guests'}`],
    ...(b.kind === 'stay'
      ? ([
          ['Check-in', `${b.start} from ${p.policies.checkIn}`],
          ['Check-out', `${b.end} by ${p.policies.checkOut}`],
          ['Room', unit],
        ] as [string, string][])
      : ([
          ['Date and time', bookingWhen(b)],
          [KIND_TEXT[b.kind].unit, unit],
        ] as [string, string][])),
    ...(b.eventType ? ([['Event type', b.eventType]] as [string, string][]) : []),
    ...priceRows(b),
    [
      'Address',
      `${p.location.address}, ${p.location.locality}, ${p.location.city} ${p.location.pincode}`,
    ],
    ['Contact', p.basic.mobile],
  ];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Voucher ${escape(b.code)}</title>
<style>body{font:16px/1.5 sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;color:#162311}
th{text-align:left;font-weight:400;color:#4b5563;padding:.5rem 2rem .5rem 0;vertical-align:top}td{font-weight:600}
svg{display:block;width:11rem;margin:1.5rem 0 .5rem}</style>
<h1>${escape(p.name)}</h1><p>Booking voucher from Book Your Hour (sample data)</p>
${renderSVG(qrText(b))}<p>${b.kind === 'ticket' ? 'Scan at the gate to check in, and again on your way out.' : 'Show this code when you arrive.'}</p>
<table>${rows.map(([k, v]) => `<tr><th scope="row">${escape(k)}</th><td>${escape(v)}</td></tr>`).join('')}</table></html>`;
};

export const downloadVoucher = (b: Booking, unit: string, p: Property): void =>
  saveFile(`voucher-${b.code}.html`, voucherHtml(b, unit, p), 'text/html');
