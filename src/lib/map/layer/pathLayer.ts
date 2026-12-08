import { altitudeColor } from '@/utils/geo';
import { Cartesian3, Color } from '@cesium/core';
import { Material, PolylineCollection } from '@cesium/engine';
import { requestRender } from '../useMap';

/** Longitude, latitude, metres */
export type Coordinates = [number, number, number];

const WIDTH = 4;

const path = new PolylineCollection();
// The piece between the newest path point and the moving aircraft. Separate, because it changes every frame.
const tailCollection = new PolylineCollection();
const tail = tailCollection.add({ width: WIDTH, show: false });

let end: Cartesian3 | undefined;
let tailColor = '';

const createMaterial = (color: string) => Material.fromType('Color', { color: Color.fromCssColorString(color) });

const pathLayer = {
  primitives: [path, tailCollection],

  /** Draws the path, oldest point first. Each piece gets the colour of the altitude where it ends. */
  setPath(points: Coordinates[]) {
    const positions = points.map(([longitude, latitude, altitude]) => Cartesian3.fromDegrees(longitude, latitude, altitude));
    const colors = points.map(([, , altitude]) => altitudeColor(altitude));

    path.removeAll();
    end = positions.at(-1);
    if (!end) tail.show = false;

    for (let start = 0, i = 1; i < points.length; i++) {
      if (colors[i + 1] === colors[i]) continue;

      path.add({ positions: positions.slice(start, i + 1), width: WIDTH, material: createMaterial(colors[i]) });
      start = i;
    }

    requestRender();
  },

  /** Connects the path to the selected aircraft. Without a position, the aircraft is gone. */
  moveTail(position?: Cartesian3, altitude = 0) {
    tail.show = !!end && !!position;

    if (!end || !position) return;

    const color = altitudeColor(altitude);

    if (color !== tailColor) {
      tail.material = createMaterial(color);
      tailColor = color;
    }

    tail.positions = [end, position];
  },
};

export default pathLayer;
