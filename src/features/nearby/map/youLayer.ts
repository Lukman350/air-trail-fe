import { Cartesian3, Color } from '@cesium/core';
import { PointPrimitiveCollection } from '@cesium/engine';
import type { LatLon } from '@/features/flight/model/flightProgress';
import { requestRender } from '@/shared/map/useMap';

const dots = new PointPrimitiveCollection();

/** The visitor's own position. */
const youLayer = {
  primitives: [dots],

  set([latitude, longitude]: LatLon) {
    dots.removeAll();
    dots.add({ position: Cartesian3.fromDegrees(longitude, latitude), pixelSize: 13, color: Color.fromCssColorString('#2563eb'), outlineColor: Color.WHITE, outlineWidth: 3 });
    requestRender();
  },
};

export default youLayer;
