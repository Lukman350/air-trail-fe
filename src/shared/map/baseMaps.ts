import { Credit, ImageryLayer, OpenStreetMapImageryProvider } from '@cesium/engine';
import { t } from '@/shared/lib/i18n';

export type BaseMapId = 'light' | 'osm';

export const BASE_MAP_KEY = 'air-trail.baseMap';

// OpenStreetMap requires its credit to be visible on the map
const openStreetMap = () =>
  new OpenStreetMapImageryProvider({
    url: 'https://tile.openstreetmap.org/',
    credit: new Credit('© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a>', true),
  });

export const BASE_MAPS: Record<BaseMapId, { name: string; createLayer: () => ImageryLayer }> = {
  // The same tiles, pale and grey, so the aircraft stand out. Light basemaps without a key (CARTO) now need one.
  light: { name: t('Light'), createLayer: () => new ImageryLayer(openStreetMap(), { saturation: 0.35, brightness: 1.05, contrast: 0.95, gamma: 1.05 }) },
  osm: { name: 'OpenStreetMap', createLayer: () => new ImageryLayer(openStreetMap()) },
};

/** The stored choice, or the light map for nothing or a value from an older version. */
export const readBaseMap = (stored: string | null): BaseMapId => (stored && Object.hasOwn(BASE_MAPS, stored) ? (stored as BaseMapId) : 'light');

/** The stored choice; private browsing may refuse storage. */
export function loadBaseMap(): BaseMapId {
  try {
    return readBaseMap(localStorage.getItem(BASE_MAP_KEY));
  } catch {
    return 'light';
  }
}

export function saveBaseMap(id: BaseMapId) {
  try {
    localStorage.setItem(BASE_MAP_KEY, id);
  } catch {
    // Not remembered, but the map still changes
  }
}
