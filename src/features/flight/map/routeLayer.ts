import ndb from '@/assets/icons/ndb.svg';
import vorDme from '@/assets/icons/vor-dme.svg';
import waypoint from '@/assets/icons/waypoint.svg';
import type { RouteLeg, RoutePoint } from '../model/flightRoute';
import { ArcType, Cartesian2, Cartesian3, Color, GeometryInstance, PolylineGeometry } from '@cesium/core';
import {
  BillboardCollection,
  HorizontalOrigin,
  LabelCollection,
  LabelStyle,
  Material,
  PointPrimitiveCollection,
  PolylineMaterialAppearance,
  Primitive,
  PrimitiveCollection,
  VerticalOrigin,
} from '@cesium/engine';
import { requestRender } from '@/shared/map/useMap';

// Above the globe, which would cover a line on it between the points of the arc
const HEIGHT = 1_000;
const COLOR = Color.fromCssColorString('#334155').withAlpha(0.8);

// As on aeronautical charts. The airports at the ends have a dot.
const SYMBOLS: Record<string, string> = { POINT: waypoint, 'VOR/DME': vorDme, NDB: ndb };

const SYMBOL_SIZE = 18;
const LABEL_COLOR = Color.fromCssColorString('#1e293b');

const line = new PrimitiveCollection();
const points = new PointPrimitiveCollection();
const symbols = new BillboardCollection();
const labels = new LabelCollection();

/** The planned route of the selected aircraft, dashed, along the shortest way over the globe, with the symbol and name of each point. A click on a leg gives its RouteLeg. */
const routeLayer = {
  primitives: [line, points, symbols, labels],

  set(route: RoutePoint[]) {
    line.removeAll();
    points.removeAll();
    symbols.removeAll();
    labels.removeAll();

    if (route.length >= 2) {
      line.add(
        new Primitive({
          geometryInstances: route.slice(1).map((to, i) => {
            const from = route[i];

            return new GeometryInstance({
              id: { from, to } satisfies RouteLeg,
              geometry: new PolylineGeometry({
                positions: [from, to].map(({ latitude, longitude }) => Cartesian3.fromDegrees(longitude, latitude, HEIGHT)),
                width: 2,
                arcType: ArcType.GEODESIC,
              }),
            });
          }),
          appearance: new PolylineMaterialAppearance({ material: Material.fromType('PolylineDash', { color: COLOR, dashLength: 16 }) }),
          asynchronous: false,
        })
      );

      for (const { latitude, longitude, name, type } of route) {
        const position = Cartesian3.fromDegrees(longitude, latitude, HEIGHT);
        const symbol = SYMBOLS[type];

        if (symbol) symbols.add({ position, image: symbol, width: SYMBOL_SIZE, height: SYMBOL_SIZE });
        else points.add({ position, pixelSize: 5, color: COLOR, outlineColor: Color.WHITE, outlineWidth: 1 });
        if (name) {
          labels.add({
            position,
            text: name,
            font: 'bold 11px "IBM Plex Sans", sans-serif',
            fillColor: LABEL_COLOR,
            outlineColor: Color.WHITE,
            outlineWidth: 3,
            style: LabelStyle.FILL_AND_OUTLINE,
            horizontalOrigin: HorizontalOrigin.LEFT,
            verticalOrigin: VerticalOrigin.CENTER,
            pixelOffset: new Cartesian2(symbol ? 13 : 7, 0),
          });
        }
      }
    }

    requestRender();
  },
};

export default routeLayer;
