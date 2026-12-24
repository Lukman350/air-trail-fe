import { Camera, CesiumWidget, Credit, CreditDisplay } from '@cesium/engine';
import { create } from 'zustand';
import { IndonesiaBound } from '@/shared/map/view';
import { BASE_MAPS, loadBaseMap, saveBaseMap, type BaseMapId } from '@/shared/map/baseMaps';

interface MapStore {
  map?: CesiumWidget;
  baseMap: BaseMapId;
  initMap: (mapElement: HTMLDivElement) => void;
  setBaseMap: (id: BaseMapId) => void;
}

const useMap = create<MapStore>((set, get) => ({
  map: undefined,
  baseMap: loadBaseMap(),
  initMap: (mapElement) => {
    // The layers live as long as the page, so the map does too
    if (get().map) return;

    Camera.DEFAULT_VIEW_RECTANGLE = IndonesiaBound;
    Camera.DEFAULT_VIEW_FACTOR = 0;

    // Replaces the Cesium ion logo: that service is not used
    CreditDisplay.cesiumCredit = new Credit('<a href="https://cesium.com/cesiumjs/" target="_blank">CesiumJS</a>', true);

    const map = new CesiumWidget(mapElement, {
      // Instead of Cesium's default imagery, which needs a Cesium ion token
      baseLayer: BASE_MAPS[get().baseMap].createLayer(),
      // Draw only when something changed; the layers call requestRender
      requestRenderMode: true,
      maximumRenderTimeChange: Infinity,
      useBrowserRecommendedResolution: false,
    });

    // Not into the 3D aircraft; the largest is 74 m long
    map.scene.screenSpaceCameraController.minimumZoomDistance = 100;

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
  setBaseMap: (id) => {
    const { map } = get();
    saveBaseMap(id);
    set({ baseMap: id });
    if (!map) return;

    const old = map.imageryLayers.get(0);
    map.imageryLayers.add(BASE_MAPS[id].createLayer(), 0);
    map.imageryLayers.remove(old);
    map.scene.requestRender();
  },
}));

export const requestRender = () => useMap.getState().map?.scene.requestRender();

export default useMap;
