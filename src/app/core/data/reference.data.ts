import type { CancellationPolicyId, PropertyKind, PropertyType, Role } from '../models';
import type { IconName } from '../../ui/icons';

export const img = (name: string): string => `/images/${name}.webp`;

export interface TypeOption {
  type: PropertyType;
  kind: PropertyKind;
  icon: IconName;
  hint: string;
}

export const TYPE_OPTIONS: TypeOption[] = [
  { type: 'Hotel', kind: 'stay', icon: 'hotel', hint: 'Rooms sold by category' },
  { type: 'Homestay', kind: 'stay', icon: 'house', hint: 'Guests stay in your home' },
  { type: 'Villa', kind: 'stay', icon: 'trees', hint: 'A private house' },
  { type: 'Apartment', kind: 'stay', icon: 'building-2', hint: 'A flat with a kitchen' },
  { type: 'Resort', kind: 'stay', icon: 'palmtree', hint: 'Rooms with leisure facilities' },
  { type: 'Guest house', kind: 'stay', icon: 'door-open', hint: 'A small place with a few rooms' },
  { type: 'Bed and breakfast', kind: 'stay', icon: 'bed-double', hint: 'Rooms with breakfast' },
  { type: 'Farm stay', kind: 'stay', icon: 'tent-tree', hint: 'Rooms on a working farm' },
  { type: 'Cottage', kind: 'stay', icon: 'key-round', hint: 'A small independent house' },
  { type: 'Houseboat', kind: 'stay', icon: 'sailboat', hint: 'Overnight stays on the water' },
  { type: 'Heritage home', kind: 'stay', icon: 'castle', hint: 'An older home with history' },
  { type: 'Restaurant', kind: 'restaurant', icon: 'utensils', hint: 'Table bookings by time slot' },
  { type: 'Café', kind: 'restaurant', icon: 'coffee', hint: 'Coffee, snacks and light meals' },
  { type: 'Bar', kind: 'restaurant', icon: 'wine', hint: 'Drinks with table booking' },
];

/** The first nine match the guest app's amenity filter. */
export const AMENITIES: Record<PropertyKind, { group: string; items: string[] }[]> = {
  stay: [
    {
      group: 'Shown in guest filters',
      items: [
        'Pool',
        'Free WiFi',
        'Parking',
        'Breakfast included',
        'AC',
        'Gym',
        'Spa',
        'Pet friendly',
        'Window View',
      ],
    },
    {
      group: 'In the room',
      items: ['TV', 'Mini bar', 'Work desk', 'Balcony', 'Geyser', 'Room service'],
    },
    {
      group: 'At the property',
      items: ['Lift', 'Power backup', 'Garden', 'Kitchen', 'Wheelchair access'],
    },
  ],
  restaurant: [
    {
      group: 'Shown in guest filters',
      items: ['AC', 'Parking', 'Free WiFi', 'Window View', 'Pet friendly'],
    },
    {
      group: 'At the restaurant',
      items: [
        'Outdoor seating',
        'Rooftop',
        'Live music',
        'Valet parking',
        'High chairs',
        'Wheelchair access',
      ],
    },
  ],
};

export const CANCELLATION_POLICIES: {
  id: CancellationPolicyId;
  name: string;
  stay: string;
  restaurant: string;
}[] = [
  {
    id: 'flexible',
    name: 'Flexible',
    stay: 'Free until 24 hours before check-in, then one night is charged',
    restaurant: 'Free until 4 hours before the booking, then the ₹200 hold is kept',
  },
  {
    id: 'moderate',
    name: 'Moderate',
    stay: 'Free until 3 days before check-in, then one night is charged',
    restaurant: 'Free until 12 hours before the booking, then the ₹200 hold is kept',
  },
  {
    id: 'strict',
    name: 'Strict',
    stay: 'Free until 7 days before check-in, then half the stay is charged',
    restaurant: 'Free until 24 hours before the booking, then the ₹200 hold is kept',
  },
];

export const TABLE_HOLD = 200;
/** How long a partner has to accept a booking, and a guest to pay after that. */
export const ACCEPT_WINDOW_HOURS = 2;

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  manager: 'Manager',
  'front-desk': 'Front desk',
};

export const STAY_LIBRARY: string[] = [
  'room-grand-deluxe-hero',
  'hotel-room-yellow-bed',
  'room-junior-suite',
  'hotel-room-twin-white',
  'strip-cabin-twin',
  'strip-window-tub',
  'feature-bathroom',
  'feature-living-area',
  'photo-lounge-view',
  'strip-breakfast-bed',
  'photo-courtyard',
  'strip-tufted-bed',
].map(img);

export const RESTAURANT_LIBRARY: string[] = [
  'photo-dining-tables',
  'photo-atrium-dining',
  'photo-bar-lounge',
  'amber-terrace',
  'amber-rooftop-lounge',
  'amber-plated-duck',
  'photo-plated-dish',
  'amber-chef-plating',
  'strip-dine-2',
  'strip-dine-3',
  'amber-dining-room',
  'restaurant-sky-grill-rooftop',
].map(img);
