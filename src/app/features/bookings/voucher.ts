import { renderSVG } from 'uqr';

import { countOf, language } from '../../core/language';
import { billOf } from '../../core/data/bill';
import { qrText } from '../../core/data/gate';
import { term } from '../../core/data/terms';
import { tokensOff } from '../../core/data/price';
import { toMinutes, toTime } from '../../core/dates';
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
    [b.kind === 'table' ? $localize`Table hold` : $localize`Price`, inr(price.base)],
    [price.promotion?.name ?? '', price.promotion?.off && `−${inr(price.promotion.off)}`],
    [$localize`Tax (${price.taxRate}:taxRate:%)`, price.tax && inr(price.tax)],
    ...b.drinks.map((d): [string, string] => [
      `${d.name} × ${d.quantity}`,
      inr(d.price * d.quantity),
    ]),
    [$localize`Pay-now discount`, price.payNow?.off && `−${inr(price.payNow.off)}`],
    [$localize`Coupon ${price.coupon?.code}:code:`, price.coupon && `−${inr(price.coupon.off)}`],
    [$localize`Tokens`, price.tokens && `−${inr(tokensOff(price))}`],
    [$localize`Total`, b.kind === 'table' ? null : inr(b.amount)],
    [$localize`Paid`, inr(bill.inApp + bill.atVenue)],
    [$localize`Still to pay`, bill.pending === null ? $localize`The food bill` : inr(bill.pending)],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
};

/** Builds a printable voucher. Every value is escaped because guest and property names are free text. */
export const voucherHtml = (b: Booking, unit: string, p: Property): string => {
  const rows: [string, string][] = [
    [$localize`Booking code`, b.code],
    [$localize`Guest`, `${b.guestName}, ${countOf(b.guests, $localize`guest`)}`],
    ...(b.kind === 'stay'
      ? ([
          [$localize`Check-in`, $localize`${b.start}:start: from ${p.policies.checkIn}:checkIn:`],
          [
            $localize`Check-out`,
            $localize`${b.end}:end: by ${toTime(toMinutes(p.policies.checkOut) + (b.late?.hours ?? 0) * 60)}:checkOut:`,
          ],
          [$localize`Room`, unit],
        ] as [string, string][])
      : ([
          [$localize`Date and time`, bookingWhen(b)],
          [KIND_TEXT[b.kind].unit, unit],
        ] as [string, string][])),
    ...(b.eventType ? ([[$localize`Event type`, term(b.eventType)]] as [string, string][]) : []),
    ...priceRows(b),
    [
      $localize`Address`,
      `${p.location.address}, ${p.location.locality}, ${p.location.city} ${p.location.pincode}`,
    ],
    [$localize`Contact`, p.basic.mobile],
  ];
  return `<!doctype html><html lang="${language() || 'en'}"><meta charset="utf-8"><title>${$localize`Voucher ${escape(b.code)}:code:`}</title>
<style>body{font:16px/1.5 sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;color:#162311}
th{text-align:left;font-weight:400;color:#4b5563;padding:.5rem 2rem .5rem 0;vertical-align:top}td{font-weight:600}
svg{display:block;width:11rem;margin:1.5rem 0 .5rem}</style>
<h1>${escape(p.name)}</h1><p>${$localize`Booking voucher from Book Your Hour (sample data)`}</p>
${renderSVG(qrText(b))}<p>${b.kind === 'ticket' ? $localize`Scan at the gate to check in, and again on your way out.` : $localize`Show this code when you arrive.`}</p>
<table>${rows.map(([k, v]) => `<tr><th scope="row">${escape(k)}</th><td>${escape(v)}</td></tr>`).join('')}</table></html>`;
};

export const downloadVoucher = (b: Booking, unit: string, p: Property): void =>
  saveFile(`voucher-${b.code}.html`, voucherHtml(b, unit, p), 'text/html');
