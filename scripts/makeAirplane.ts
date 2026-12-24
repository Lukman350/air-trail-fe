// Makes public/assets/models/airplane.glb, a plain twin-engine airliner. Run: bun scripts/makeAirplane.ts
// The aircraft is 1 long and stands on y = 0; +y is up, +z is the nose. The light is baked into the colours,
// because Cesium's sun would leave aircraft black at night.

type Point = [number, number, number];

const positions: number[] = [];
const colors: number[] = [];

const subtract = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const normalize = (a: Point): Point => {
  const length = Math.hypot(...a);
  return [a[0] / length, a[1] / length, a[2] / length];
};
const LIGHT = normalize([0.35, 1, 0.25]);

/** A flat triangle, counterclockwise seen from outside. */
function triangle(a: Point, b: Point, c: Point) {
  const [u, v] = [subtract(b, a), subtract(c, a)];
  const cross: Point = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];

  if (Math.hypot(...cross) < 1e-9) return;

  const normal = normalize(cross);
  const shade = 0.5 + 0.5 * (normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]);

  for (const point of [a, b, c]) {
    positions.push(...point);
    colors.push(shade, shade, shade);
  }
}

const quad = (a: Point, b: Point, c: Point, d: Point) => {
  triangle(a, b, c);
  triangle(a, c, d);
};

/** A round body along z through rings of [z, height of the middle, radius], from tail to nose. */
function body(rings: [number, number, number][], x = 0, sides = 16) {
  const at = ([z, y, radius]: [number, number, number], side: number): Point => {
    const angle = (side / sides) * 2 * Math.PI;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z];
  };

  for (let ring = 1; ring < rings.length; ring++) {
    for (let side = 0; side < sides; side++) {
      quad(at(rings[ring - 1], side), at(rings[ring - 1], side + 1), at(rings[ring], side + 1), at(rings[ring], side));
    }
  }
}

/** A wing between two profiles [leading edge, trailing edge], with a thickness at each. */
function wing(root: [Point, Point], tip: [Point, Point], thickness: Point, tipThickness: Point) {
  const add = (a: Point, b: Point, sign: number): Point => [a[0] + (sign * b[0]) / 2, a[1] + (sign * b[1]) / 2, a[2] + (sign * b[2]) / 2];
  // Thickest in the middle, sharp at both edges
  const section = ([front, back]: [Point, Point], thick: Point): Point[] => {
    const middle: Point = [front[0] * 0.65 + back[0] * 0.35, front[1] * 0.65 + back[1] * 0.35, front[2] * 0.65 + back[2] * 0.35];
    return [front, add(middle, thick, 1), back, add(middle, thick, -1)];
  };
  const [inner, outer] = [section(root, thickness), section(tip, tipThickness)];

  for (let i = 0; i < 4; i++) quad(inner[i], outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4]);
  quad(outer[0], outer[3], outer[2], outer[1]);
}

const AXIS = 0.1;

body([
  [-0.5, AXIS + 0.028, 0], [-0.485, AXIS + 0.026, 0.01], [-0.36, AXIS + 0.012, 0.036], [-0.22, AXIS, 0.053], [0.34, AXIS, 0.053],
  [0.41, AXIS - 0.003, 0.047], [0.46, AXIS - 0.009, 0.033], [0.49, AXIS - 0.014, 0.015], [0.5, AXIS - 0.016, 0],
]);

for (const side of [1, -1]) {
  const place = (x: number, y: number, z: number): Point => [side * x, y, z];
  // Mirrored, the triangles would turn inside out
  const both = (root: [Point, Point], tip: [Point, Point], thick: number, tipThick: number) =>
    wing(root, tip, [0, side * thick, 0], [0, side * tipThick, 0]);

  both([place(0.03, AXIS - 0.03, 0.14), place(0.03, AXIS - 0.03, -0.07)], [place(0.17, AXIS - 0.012, 0.035), place(0.17, AXIS - 0.012, -0.07)], 0.026, 0.014);
  both([place(0.17, AXIS - 0.012, 0.035), place(0.17, AXIS - 0.012, -0.07)], [place(0.47, AXIS + 0.028, -0.125), place(0.47, AXIS + 0.028, -0.165)], 0.014, 0.005);
  both([place(0.01, AXIS + 0.025, -0.38), place(0.01, AXIS + 0.025, -0.47)], [place(0.165, AXIS + 0.04, -0.465), place(0.165, AXIS + 0.04, -0.5)], 0.01, 0.004);
  body([[-0.02, AXIS - 0.057, 0], [-0.015, AXIS - 0.057, 0.014], [0.03, AXIS - 0.057, 0.026], [0.1, AXIS - 0.057, 0.027], [0.105, AXIS - 0.057, 0.022], [0.09, AXIS - 0.057, 0]], side * 0.155, 12);
}

wing([[0, AXIS + 0.04, -0.33], [0, AXIS + 0.035, -0.465]], [[0, AXIS + 0.2, -0.455], [0, AXIS + 0.2, -0.505]], [-0.013, 0, 0], [-0.005, 0, 0]);

const buffer = Buffer.concat([Buffer.from(new Float32Array(positions).buffer), Buffer.from(new Float32Array(colors).buffer)]);
const count = positions.length / 3;
const range = (pick: 'min' | 'max') => [0, 1, 2].map((axis) => Math.fround(positions.filter((_, i) => i % 3 === axis).reduce((a, b) => Math[pick](a, b))));

const gltf = {
  asset: { version: '2.0', generator: 'air-trail scripts/makeAirplane.ts' },
  extensionsUsed: ['KHR_materials_unlit'],
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 }, material: 0 }] }],
  materials: [{ doubleSided: true, extensions: { KHR_materials_unlit: {} } }],
  accessors: [
    { bufferView: 0, componentType: 5126, count, type: 'VEC3', min: range('min'), max: range('max') },
    { bufferView: 1, componentType: 5126, count, type: 'VEC3' },
  ],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: count * 12, target: 34962 },
    { buffer: 0, byteOffset: count * 12, byteLength: count * 12, target: 34962 },
  ],
  buffers: [{ byteLength: buffer.length }],
};

const text = JSON.stringify(gltf);
const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4));
const header = (length: number, type: string) => {
  const chunk = Buffer.alloc(8);
  chunk.writeUInt32LE(length, 0);
  chunk.write(type, 4, 'latin1');
  return chunk;
};
const start = Buffer.alloc(12);
start.write('glTF', 0, 'latin1');
start.writeUInt32LE(2, 4);
start.writeUInt32LE(12 + 8 + json.length + 8 + buffer.length, 8);

await Bun.write(new URL('../public/assets/models/airplane.glb', import.meta.url), Buffer.concat([start, header(json.length, 'JSON'), json, header(buffer.length, 'BIN\0'), buffer]));
console.log(`${count / 3} triangles, ${range('min')} to ${range('max')}`);
