/**
 * Where the map pictures come from. OpenStreetMap's own server is fine for a demo, but it gives no
 * guarantee to commercial apps, so the real app needs a tile provider of its own here.
 */
export const MAP_TILES = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
  maxZoom: 19,
};
