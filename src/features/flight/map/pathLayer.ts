import type { Cat021 } from '@/features/traffic/model/cat021';
import { altitudeColor, countPassed } from '@/shared/lib/geo';
import { Cartesian3, Color } from '@cesium/core';
import { Material, PolylineCollection } from '@cesium/engine';
import { requestRender } from '@/shared/map/useMap';

/** Longitude, latitude, metres */
export type Coordinates = [number, number, number];

const WIDTH = 4;

const path = new PolylineCollection();
// The piece between the newest path point and the moving aircraft. Separate, because it changes every frame.
const tailCollection = new PolylineCollection();
const tail = tailCollection.add({ width: WIDTH, show: false });

let points: Coordinates[] = [];
// How many of the points are drawn; the rest are still ahead of the aircraft
let drawn = 0;
let end: Cartesian3 | undefined;
let tailColor = '';

const createMaterial = (color: string) => Material.fromType('Color', { color: Color.fromCssColorString(color) });

/** Draws the first points of the path. Each piece gets the colour of the altitude where it ends. */
function draw(count: number) {
  const visible = points.slice(0, count);
  const positions = visible.map(([longitude, latitude, altitude]) => Cartesian3.fromDegrees(longitude, latitude, altitude));
  const colors = visible.map(([, , altitude]) => altitudeColor(altitude));

  drawn = count;
  path.removeAll();
  end = positions.at(-1);
  if (!end) tail.show = false;

  for (let start = 0, i = 1; i < visible.length; i++) {
    if (colors[i + 1] === colors[i]) continue;

    path.add({ positions: positions.slice(start, i + 1), width: WIDTH, material: createMaterial(colors[i]) });
    start = i;
  }

  requestRender();
}

const pathLayer = {
  primitives: [path, tailCollection],

  /** Oldest point first. */
  setPath(next: Coordinates[]) {
    points = next;
    draw(points.length);
  },

  /** Connects the path to the selected aircraft. Without one, the aircraft is gone. */
  moveTail(plane?: Cat021, position?: Cartesian3, altitude = 0) {
    const passed = plane ? countPassed(points, plane) : drawn;

    if (passed !== drawn) draw(passed);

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
