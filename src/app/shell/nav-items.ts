import type { FeatureId, Property } from '../core/models';
import type { IconName } from '../ui/icons';

export interface NavItem {
  /** Two items may share a path when they never apply to the same kind of property. */
  path: string;
  label: string;
  icon: IconName;
  managerOnly?: boolean;
  /** Only useful once guests can book. */
  liveOnly?: boolean;
  kinds?: Property['kind'][];
  /** Hidden while this is switched off for the vendor. */
  feature?: FeatureId;
  /** Open to everyone, even before there is a property. */
  always?: boolean;
  /** Shown in the bottom bar on phones. */
  primary?: boolean;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: $localize`Every day`,
    items: [
      { path: '/today', label: $localize`Today`, icon: 'sun', always: true, primary: true },
      {
        path: '/bookings',
        label: $localize`Bookings`,
        icon: 'calendar-days',
        liveOnly: true,
        primary: true,
      },
      {
        path: '/check-in',
        label: $localize`Check-in`,
        icon: 'scan-line',
        liveOnly: true,
        primary: true,
      },
      {
        path: '/messages',
        label: $localize`Messages`,
        icon: 'message-square',
        feature: 'messages',
        liveOnly: true,
        primary: true,
      },
      { path: '/notices', label: $localize`Notices`, icon: 'megaphone', always: true },
    ],
  },
  {
    label: $localize`Selling`,
    items: [
      {
        path: '/rates',
        label: $localize`Rates and availability`,
        icon: 'indian-rupee',
        managerOnly: true,
        liveOnly: true,
        kinds: ['stay'],
      },
      {
        path: '/booking-view',
        label: $localize`Booking view`,
        icon: 'layout-grid',
        kinds: ['restaurant', 'hall'],
      },
      {
        path: '/space-calendar',
        label: $localize`Space calendar`,
        icon: 'calendar-days',
        liveOnly: true,
        kinds: ['hall'],
      },
      {
        path: '/events',
        label: $localize`Events and tickets`,
        icon: 'ticket',
        kinds: ['hall'],
        feature: 'events',
      },
      { path: '/showtimes', label: $localize`Showtimes`, icon: 'calendar-days', kinds: ['cinema'] },
      {
        path: '/events',
        label: $localize`Movies and screens`,
        icon: 'clapperboard',
        kinds: ['cinema'],
      },
      {
        path: '/events',
        label: $localize`Seminars and tickets`,
        icon: 'graduation-cap',
        kinds: ['seminar'],
      },
      {
        path: '/events',
        label: $localize`Matches and stands`,
        icon: 'trophy',
        kinds: ['stadium'],
      },
      {
        path: '/drinks',
        label: $localize`Drinks menu`,
        icon: 'wine',
        managerOnly: true,
        kinds: ['hall', 'cinema', 'seminar', 'stadium'],
        feature: 'events',
      },
      {
        path: '/rules',
        label: $localize`Prices and rules`,
        icon: 'settings',
        managerOnly: true,
        kinds: ['stay', 'restaurant', 'hall'],
      },
      {
        path: '/promotions',
        label: $localize`Promotions`,
        icon: 'tag',
        managerOnly: true,
        liveOnly: true,
        feature: 'promotions',
      },
      {
        path: '/calendar-sync',
        label: $localize`Calendar sync`,
        icon: 'refresh-cw',
        feature: 'calendar-sync',
        managerOnly: true,
        liveOnly: true,
        kinds: ['stay'],
      },
    ],
  },
  {
    label: $localize`Results`,
    items: [
      {
        path: '/payments',
        label: $localize`Payments`,
        icon: 'file-text',
        managerOnly: true,
        liveOnly: true,
      },
      {
        path: '/reviews',
        label: $localize`Reviews`,
        icon: 'star',
        liveOnly: true,
        feature: 'reviews',
      },
      {
        path: '/performance',
        label: $localize`Performance`,
        icon: 'chart-column',
        feature: 'performance',
        managerOnly: true,
        liveOnly: true,
      },
    ],
  },
  {
    label: $localize`Setup`,
    items: [
      { path: '/properties', label: $localize`Properties`, icon: 'building-2', always: true },
      { path: '/plan', label: $localize`Plan`, icon: 'sparkles', managerOnly: true },
      { path: '/team', label: $localize`Team`, icon: 'users', managerOnly: true },
    ],
  },
];

export const canOpen = (
  item: NavItem,
  property: Property | null,
  canManage: boolean,
  hasFeature: (id: FeatureId) => boolean,
): boolean => {
  if (item.always) return true;
  if (!property) return false;
  if (item.feature && !hasFeature(item.feature)) return false;
  if (item.managerOnly && !canManage) return false;
  if (item.liveOnly && property.status !== 'live' && property.status !== 'suspended') return false;
  return !item.kinds || item.kinds.includes(property.kind);
};
