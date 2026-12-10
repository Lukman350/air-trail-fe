import { Camera, CesiumWidget, Credit, CreditDisplay, ImageryLayer, OpenStreetMapImageryProvider } from '@cesium/engine';
import { create } from 'zustand';
import { IndonesiaBound } from '@/shared/map/view';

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

    // A touchpad pinch arrives as ctrl + wheel with small steps, which Cesium ignores. Pass it on as a normal wheel event.
    mapElement.addEventListener(
      'wheel',
      (event) => {
        if (!event.ctrlKey) return;

        event.preventDefault();
        event.stopPropagation();
        // At most one click of a mouse wheel, for a real ctrl + wheel
        const deltaY = Math.max(-100, Math.min(event.deltaY * 10, 100));
        event.target?.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
      },
      { capture: true, passive: false }
    );

    set({ map });
  },
}));

export const requestRender = () => useMap.getState().map?.scene.requestRender();

export default useMap;
