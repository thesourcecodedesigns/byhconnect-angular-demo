import type { ImportedListing, PhotoCategory, RoomType } from '../models';
import { img } from './reference.data';

type SampleRoom = [
  name: string,
  units: number,
  price: number,
  guests: number,
  beds: string,
  sizeSqft: number,
  breakfast?: boolean,
];

export interface SampleListing extends Omit<
  ImportedListing,
  'siteName' | 'link' | 'photos' | 'roomTypes'
> {
  rooms: SampleRoom[];
  images: [string, PhotoCategory][];
}

const HOTELS: SampleListing[] = [
  {
    type: 'Hotel',
    listingChoice: 'grouped',
    name: 'Harbour Lantern Hotel',
    description:
      'A 24-room hotel a short walk from the Fort Kochi waterfront, with a courtyard café, air-conditioned rooms and free parking. The ferry to Ernakulam is ten minutes away.',
    location: {
      address: '8 Sample Street',
      locality: 'Fort Kochi',
      city: 'Kochi',
      pincode: '682001',
      lat: 9.9658,
      lng: 76.2421,
      directions: '',
    },
    rooms: [
      ['Standard Room', 12, 3200, 2, '1 queen bed', 210, true],
      ['Deluxe Room', 8, 4400, 3, '1 king bed', 290, true],
      ['Family Suite', 4, 6900, 4, '1 king bed and 2 single beds', 440, true],
    ],
    amenities: ['Free WiFi', 'Parking', 'Breakfast included', 'AC', 'TV', 'Lift', 'Power backup'],
    images: [
      ['photo-courtyard', 'Exterior'],
      ['hotel-room-yellow-bed', 'Rooms'],
      ['hotel-room-twin-white', 'Rooms'],
      ['room-executive-peek', 'Rooms'],
      ['feature-bathroom', 'Bathroom'],
      ['photo-atrium-dining', 'Dining'],
    ],
    policies: {
      checkIn: '13:00',
      checkOut: '11:00',
      houseRules: 'No smoking in the rooms. Visitors leave by 9 PM.',
      petsAllowed: false,
    },
  },
  {
    type: 'Hotel',
    listingChoice: 'grouped',
    name: 'Palm Junction Stay',
    description:
      'A simple city hotel near the railway station with 18 air-conditioned rooms, free WiFi and a front desk that is open all day and night. Good for work trips and early trains.',
    location: {
      address: '21 Sample Road',
      locality: 'Thampanoor',
      city: 'Trivandrum',
      pincode: '695001',
      lat: 8.4875,
      lng: 76.9525,
      directions: '',
    },
    rooms: [
      ['Classic Room', 14, 1450, 2, '1 queen bed', 160],
      ['Premium Room', 4, 1950, 3, '1 queen bed and 1 single bed', 220],
    ],
    amenities: ['Free WiFi', 'AC', 'TV', 'Geyser', 'Power backup', 'Lift'],
    images: [
      ['hotel-room-modern-slats', 'Rooms'],
      ['strip-tufted-bed', 'Rooms'],
      ['room-deluxe-alt', 'Rooms'],
      ['strip-window-tub', 'Bathroom'],
    ],
    policies: {
      checkIn: '12:00',
      checkOut: '11:00',
      houseRules: 'Quiet hours from 10 PM to 6 AM.',
      petsAllowed: false,
    },
  },
];

const HOMES: SampleListing[] = [
  {
    type: 'Villa',
    listingChoice: 'entire',
    name: 'Coconut Grove Villa',
    description:
      'A private three-bedroom villa among coconut palms with a small pool, a full kitchen and a shaded veranda. The beach is a five-minute walk along a quiet lane.',
    location: {
      address: '',
      locality: 'Marari Beach',
      city: 'Alappuzha',
      pincode: '',
      lat: 9.6006,
      lng: 76.2988,
      directions: '',
    },
    rooms: [['Entire villa', 1, 11500, 6, '2 king beds and 2 single beds', 1850]],
    amenities: ['Pool', 'Free WiFi', 'Parking', 'AC', 'Kitchen', 'Garden', 'Pet friendly'],
    images: [
      ['photo-lounge-view', 'Common areas'],
      ['feature-living-area', 'Common areas'],
      ['feature-bedroom', 'Rooms'],
      ['gallery-suite-02', 'Rooms'],
      ['strip-window-tub', 'Bathroom'],
    ],
    policies: {
      checkIn: '15:00',
      checkOut: '10:00',
      houseRules: 'No parties. Please turn off the pool lights by 10 PM.',
      petsAllowed: true,
    },
  },
  {
    type: 'Homestay',
    listingChoice: 'individual',
    name: 'Tea Slope Homestay',
    description:
      'Two rooms in a family home above the tea gardens, each with its own bathroom and a valley view. Your hosts cook Kerala breakfasts and can arrange walks with a local guide.',
    location: {
      address: '',
      locality: 'Chithirapuram',
      city: 'Munnar',
      pincode: '',
      lat: 10.0337,
      lng: 77.0547,
      directions: '',
    },
    rooms: [
      ['Valley Room', 1, 2800, 2, '1 queen bed', 240, true],
      ['Garden Room', 1, 2400, 3, '1 queen bed and 1 single bed', 260, true],
    ],
    amenities: ['Free WiFi', 'Parking', 'Breakfast included', 'Window View', 'Garden', 'Geyser'],
    images: [
      ['strip-breakfast-bed', 'Rooms'],
      ['strip-cabin-twin', 'Rooms'],
      ['gallery-suite-04', 'Rooms'],
      ['feature-bathroom', 'Bathroom'],
    ],
    policies: {
      checkIn: '14:00',
      checkOut: '11:00',
      houseRules: 'Shoes off indoors. Dinner needs a day of notice.',
      petsAllowed: false,
    },
  },
];

const hash = (text: string): number =>
  [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The same link always gives the same made-up listing. Airbnb links give homes; other sites give hotels. */
export const sampleListing = (key: string, siteId: string): SampleListing => {
  const list = siteId === 'airbnb' ? HOMES : HOTELS;
  return list[hash(key) % list.length];
};

export const toRoomType = (id: string, room: SampleRoom): RoomType => {
  const [name, units, basePrice, maxGuests, beds, sizeSqft, breakfastIncluded = false] = room;
  return {
    id,
    name,
    units,
    basePrice,
    maxGuests,
    beds,
    sizeSqft,
    breakfastIncluded,
    extraGuestCharge: 0,
    bedroom: [],
    bathroom: [],
    amenities: [],
  };
};

export const toPhotos = (images: SampleListing['images'], newPhotoId: () => string) =>
  images.map(([name, category]) => ({ id: newPhotoId(), src: img(name), category }));
