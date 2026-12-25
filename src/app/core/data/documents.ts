import { daysBetween, today } from '../dates';
import type { Property } from '../models';
import { countOf } from './app-settings';

export type DocumentType = 'fssai' | 'lease';
export type ExpiryState = 'expired' | 'soon' | 'missing' | 'ok';

export interface ExpiringDocument {
  /** The property and the type, for example "amber:fssai". */
  key: string;
  type: DocumentType;
  property: Property;
  /** Last valid day. Empty when the vendor has not given one. */
  expires: string;
  /** Days until that day. Null without a date. */
  days: number | null;
  state: ExpiryState;
}

export const DOCUMENT_NAMES: Record<DocumentType, string> = {
  fssai: $localize`FSSAI licence`,
  lease: $localize`Lease`,
};

/** The papers of one property that run out: the food licence, and the lease when it is rented. */
export const expiringDocuments = (
  property: Property,
  alertDays: number,
  day = today(),
): ExpiringDocument[] => {
  const d = property.documents;
  const make = (type: DocumentType, expires: string): ExpiringDocument => {
    const days = expires ? daysBetween(day, expires) : null;
    const state =
      days === null ? 'missing' : days < 0 ? 'expired' : days <= alertDays ? 'soon' : 'ok';
    return { key: `${property.id}:${type}`, type, property, expires, days, state };
  };
  return [
    ...(property.kind === 'restaurant' ? [make('fssai', d.fssaiExpires)] : []),
    ...(d.leased ? [make('lease', d.leaseExpires)] : []),
  ];
};

/** For example "ends in 12 days". */
export const expiryText = ({ days }: ExpiringDocument): string => {
  if (days === null) return $localize`has no end date`;
  if (days < 0) return $localize`ended ${countOf(-days, $localize`day`)}:days: ago`;
  return days === 0
    ? $localize`ends today`
    : $localize`ends in ${countOf(days, $localize`day`)}:days:`;
};
