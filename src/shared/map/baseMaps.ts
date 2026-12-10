import { Credit, OpenStreetMapImageryProvider, UrlTemplateImageryProvider, type ImageryProvider } from '@cesium/engine';

export type BaseMapId = 'carto' | 'osm';

export const BASE_MAP_KEY = 'air-trail.baseMap';

// Both require their credit to be visible on the map
export const BASE_MAPS: Record<BaseMapId, { name: string; createProvider: () => ImageryProvider }> = {
  // Pale land and water with few labels, so the aircraft stand out. Free for non-commercial use; check the terms before launch.
  carto: {
    name: 'Light',
    createProvider: () =>
      new UrlTemplateImageryProvider({
        url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        subdomains: 'abcd',
        maximumLevel: 19,
        credit: new Credit(
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a> © <a href="https://carto.com/attributions" target="_blank">CARTO</a>',
          true
        ),
      }),
  },
  osm: {
    name: 'OpenStreetMap',
    createProvider: () =>
      new OpenStreetMapImageryProvider({
        url: 'https://tile.openstreetmap.org/',
        credit: new Credit('© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a>', true),
      }),
  },
};

/** The stored choice, or CARTO for nothing or a value from an older version. */
export const readBaseMap = (stored: string | null): BaseMapId => (stored && Object.hasOwn(BASE_MAPS, stored) ? (stored as BaseMapId) : 'carto');

/** The stored choice; private browsing may refuse storage. */
export function loadBaseMap(): BaseMapId {
  try {
    return readBaseMap(localStorage.getItem(BASE_MAP_KEY));
  } catch {
    return 'carto';
  }
}

export function saveBaseMap(id: BaseMapId) {
  try {
    localStorage.setItem(BASE_MAP_KEY, id);
  } catch {
    // Not remembered, but the map still changes
  }
}
