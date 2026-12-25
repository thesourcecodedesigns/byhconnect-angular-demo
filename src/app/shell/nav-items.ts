import type { Property } from '../core/models';
import type { IconName } from '../ui/icons';

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  managerOnly?: boolean;
  /** Only useful once guests can book. */
  liveOnly?: boolean;
  kind?: Property['kind'];
  /** Shown in the bottom bar on phones. */
  primary?: boolean;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Every day',
    items: [
      { path: '/today', label: 'Today', icon: 'sun', primary: true },
      {
        path: '/bookings',
        label: 'Bookings',
        icon: 'calendar-days',
        liveOnly: true,
        primary: true,
      },
      { path: '/check-in', label: 'Check-in', icon: 'scan-line', liveOnly: true, primary: true },
      {
        path: '/messages',
        label: 'Messages',
        icon: 'message-square',
        liveOnly: true,
        primary: true,
      },
    ],
  },
  {
    label: 'Selling',
    items: [
      {
        path: '/rates',
        label: 'Rates and availability',
        icon: 'indian-rupee',
        managerOnly: true,
        liveOnly: true,
        kind: 'stay',
      },
      { path: '/booking-view', label: 'Booking view', icon: 'layout-grid', kind: 'restaurant' },
      { path: '/promotions', label: 'Promotions', icon: 'tag', managerOnly: true, liveOnly: true },
      {
        path: '/calendar-sync',
        label: 'Calendar sync',
        icon: 'refresh-cw',
        managerOnly: true,
        liveOnly: true,
        kind: 'stay',
      },
    ],
  },
  {
    label: 'Results',
    items: [
      {
        path: '/payments',
        label: 'Payments',
        icon: 'file-text',
        managerOnly: true,
        liveOnly: true,
      },
      { path: '/reviews', label: 'Reviews', icon: 'star', liveOnly: true },
      {
        path: '/performance',
        label: 'Performance',
        icon: 'chart-column',
        managerOnly: true,
        liveOnly: true,
      },
    ],
  },
  {
    label: 'Setup',
    items: [
      { path: '/properties', label: 'Properties', icon: 'building-2' },
      { path: '/team', label: 'Team', icon: 'users', managerOnly: true },
    ],
  },
];

export const canOpen = (item: NavItem, property: Property | null, canManage: boolean): boolean => {
  if (item.path === '/properties' || item.path === '/today') return true;
  if (!property) return false;
  if (item.managerOnly && !canManage) return false;
  if (item.liveOnly && property.status !== 'live' && property.status !== 'suspended') return false;
  return !item.kind || item.kind === property.kind;
};
