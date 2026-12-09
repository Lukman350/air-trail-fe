import { Camera, CesiumWidget, Credit, CreditDisplay, ImageryLayer, OpenStreetMapImageryProvider } from '@cesium/engine';
import { create } from 'zustand';
import { IndonesiaBound } from './view';

interface MapStore {
  map?: CesiumWidget;
  initMap: (mapElement: HTMLDivElement) => void;
}

const useMap = create<MapStore>((set, get) => ({
  map: undefined,
  initMap: (mapElement) => {
    // The layers live as long as the page, so the map does too
    if (get().map) return;

    Camera.DEFAULT_VIEW_RECTANGLE = IndonesiaBound;
    Camera.DEFAULT_VIEW_FACTOR = 0;

    // Replaces the Cesium ion logo: that service is not used
    CreditDisplay.cesiumCredit = new Credit('<a href="https://cesium.com/cesiumjs/" target="_blank">CesiumJS</a>', true);

    const map = new CesiumWidget(mapElement, {
      // OpenStreetMap instead of Cesium's default imagery, which needs a Cesium ion token
      baseLayer: new ImageryLayer(
        new OpenStreetMapImageryProvider({
          url: 'https://tile.openstreetmap.org/',
          // OpenStreetMap requires this to be visible on the map
          credit: new Credit('© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a>', true),
        })
      ),
      // Draw only when something changed; the layers call requestRender
      requestRenderMode: true,
      maximumRenderTimeChange: Infinity,
      useBrowserRecommendedResolution: false,
    });

    set({ map });
  },
}));

export const requestRender = () => useMap.getState().map?.scene.requestRender();

export default useMap;
