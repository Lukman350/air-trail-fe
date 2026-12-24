import type { Cat021 } from '@/features/traffic/model/cat021';
import { altitudeColor, countPassed } from '@/shared/lib/geo';
import { Cartesian3, Color } from '@cesium/core';
import { Material, PolylineCollection } from '@cesium/engine';
import { requestRender } from '@/shared/map/useMap';
import { curveAfter, isGap, type Coordinates } from '../model/path';
import { getLostTime } from '@/features/traffic/model/estimate';

const WIDTH = 4;
// Where no sensor saw the aircraft
const GAP_WIDTH = 2;
const GAP_COLOR = 'rgb(31, 41, 55)';

const path = new PolylineCollection();
// The piece between the newest path point and the moving aircraft. Separate, because it changes every frame.
const tailCollection = new PolylineCollection();
const tail = tailCollection.add({ width: WIDTH, show: false });

let points: Coordinates[] = [];
// How many of the points are drawn; the rest are still ahead of the aircraft
let drawn = 0;
let end: Cartesian3 | undefined;
let tailColor = '';

const toPosition = ([longitude, latitude, altitude]: Coordinates) => Cartesian3.fromDegrees(longitude, latitude, altitude);
const createMaterial = (color: string) => Material.fromType('Color', { color: Color.fromCssColorString(color) });

/** Draws the first points of the path. Each piece gets the colour of the altitude where it ends; gaps are thin and dark. */
function draw(count: number) {
  const visible = points.slice(0, count);
  const positions = visible.map(toPosition);
  const colors = visible.map((point, i) => (i > 0 && isGap(visible[i - 1], point) ? GAP_COLOR : altitudeColor(point[2])));

  drawn = count;
  path.removeAll();
  end = positions.at(-1);
  if (!end) tail.show = false;

  let piece = positions.slice(0, 1);

  for (let i = 1; i < visible.length; i++) {
    piece.push(...curveAfter(points, i - 1).map(toPosition), positions[i]);
    if (colors[i + 1] === colors[i]) continue;

    path.add({ positions: piece, width: colors[i] === GAP_COLOR ? GAP_WIDTH : WIDTH, material: createMaterial(colors[i]) });
    piece = [positions[i]];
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

    // Also just after it came back: drawn late, it has not reached the first point after the gap yet
    const inGap = plane && (getLostTime(plane) || isGap(points[drawn - 1], [0, 0, altitude, plane.positionTimeMs]));
    const color = inGap ? GAP_COLOR : altitudeColor(altitude);

    if (color !== tailColor) {
      tail.width = color === GAP_COLOR ? GAP_WIDTH : WIDTH;
      tail.material = createMaterial(color);
      tailColor = color;
    }

    tail.positions = [end, position];
  },
};

export default pathLayer;
