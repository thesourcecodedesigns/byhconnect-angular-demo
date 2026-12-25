import type { City } from '../models';

/** The places on offer until the super admin changes them. */
export const buildCities = (): City[] =>
  (
    [
      ['kochi', 'Kochi', 9.9312, 76.2673],
      ['trivandrum', 'Trivandrum', 8.5241, 76.9366],
      ['kozhikode', 'Kozhikode', 11.2588, 75.7804],
      ['alappuzha', 'Alappuzha', 9.4981, 76.3388],
      ['munnar', 'Munnar', 10.0889, 77.0595],
      ['kottayam', 'Kottayam', 9.5916, 76.5222],
      ['thrissur', 'Thrissur', 10.5276, 76.2144],
      ['kannur', 'Kannur', 11.8745, 75.3704, false],
    ] as [string, string, number, number, boolean?][]
  ).map(([id, name, lat, lng, on = true]) => ({ id, name, state: 'Kerala', lat, lng, on }));

/** A new listing still has the starting pin, so the map can follow the chosen city. */
export const START_PIN = { lat: 9.9312, lng: 76.2673 };
