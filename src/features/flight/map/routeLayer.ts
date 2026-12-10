import type { RoutePoint } from '../model/flightRoute';
import { ArcType, Cartesian2, Cartesian3, Color } from '@cesium/core';
import {
  GeometryInstance,
  LabelCollection,
  LabelStyle,
  Material,
  PointPrimitiveCollection,
  PolylineGeometry,
  PolylineMaterialAppearance,
  Primitive,
  PrimitiveCollection,
  VerticalOrigin,
} from '@cesium/engine';
import { requestRender } from '@/shared/map/useMap';

// Above the globe, which would cover a line on it between the points of the arc
const HEIGHT = 1_000;
const COLOR = Color.fromCssColorString('#334155').withAlpha(0.8);

const line = new PrimitiveCollection();
const points = new PointPrimitiveCollection();
const labels = new LabelCollection();

/** The planned route of the selected aircraft, dashed, along the shortest way over the globe, with the name of each point. */
const routeLayer = {
  primitives: [line, points, labels],

  set(route: RoutePoint[]) {
    line.removeAll();
    points.removeAll();
    labels.removeAll();

    if (route.length >= 2) {
      line.add(
        new Primitive({
          geometryInstances: new GeometryInstance({
            geometry: new PolylineGeometry({
              positions: route.map(([latitude, longitude]) => Cartesian3.fromDegrees(longitude, latitude, HEIGHT)),
              width: 2,
              arcType: ArcType.GEODESIC,
            }),
          }),
          appearance: new PolylineMaterialAppearance({ material: Material.fromType('PolylineDash', { color: COLOR, dashLength: 16 }) }),
          asynchronous: false,
        })
      );

      for (const [latitude, longitude, name] of route) {
        const position = Cartesian3.fromDegrees(longitude, latitude, HEIGHT);
        points.add({ position, pixelSize: 5, color: COLOR, outlineColor: Color.WHITE, outlineWidth: 1 });
        if (name) {
          labels.add({
            position,
            text: name,
            font: 'bold 11px "IBM Plex Sans", sans-serif',
            fillColor: COLOR,
            outlineColor: Color.WHITE,
            outlineWidth: 3,
            style: LabelStyle.FILL_AND_OUTLINE,
            verticalOrigin: VerticalOrigin.BOTTOM,
            pixelOffset: new Cartesian2(0, -5),
          });
        }
      }
    }

    requestRender();
  },
};

export default routeLayer;
