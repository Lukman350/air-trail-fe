import { ArcType, Cartesian3, Color, GeometryInstance, PolylineGeometry } from '@cesium/core';
import { Material, PointPrimitiveCollection, PolylineMaterialAppearance, Primitive, PrimitiveCollection } from '@cesium/engine';
import { distanceKm } from '@/features/flight/model/flightProgress';
import { requestRender } from '@/shared/map/useMap';
import type { MeasurePoint } from '../model/measure';

const SIGNAL = Color.fromCssColorString('#e8590c');

const line = new PrimitiveCollection();
const dots = new PointPrimitiveCollection();

/** The measured points, with the shortest way between them. */
const measureLayer = {
  primitives: [line, dots],

  set(points: MeasurePoint[]) {
    line.removeAll();
    dots.removeAll();

    const [from, to] = points;
    // Metres. The globe would cover a long line on it; a short one must stay on the runway it measures.
    const height = to ? Math.min(distanceKm([from.latitude, from.longitude], [to.latitude, to.longitude]) * 5, 1000) : 0;
    const positions = points.map(({ latitude, longitude }) => Cartesian3.fromDegrees(longitude, latitude, height));

    for (const position of positions) dots.add({ position, pixelSize: 9, color: SIGNAL, outlineColor: Color.WHITE, outlineWidth: 2 });

    // Two clicks on the same spot make no line
    if (height) {
      line.add(
        new Primitive({
          geometryInstances: new GeometryInstance({ geometry: new PolylineGeometry({ positions, width: 3, arcType: ArcType.GEODESIC }) }),
          appearance: new PolylineMaterialAppearance({ material: Material.fromType('Color', { color: SIGNAL }) }),
          asynchronous: false,
        })
      );
    }

    requestRender();
  },
};

export default measureLayer;
