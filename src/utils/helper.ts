export * from './geo';

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function interpolateLatLng(a: [number, number], b: [number, number], t: number): [number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}
