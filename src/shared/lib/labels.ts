// No map imports here, so tests can run without a browser

/** A rectangle on the screen, by its centre. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Keeps the boxes in their order, without those that overlap a box kept before them. */
export function withoutOverlap<T extends Box>(boxes: T[]) {
  const kept: T[] = [];

  for (const box of boxes) {
    if (!kept.some((other) => Math.abs(other.x - box.x) * 2 < other.width + box.width && Math.abs(other.y - box.y) * 2 < other.height + box.height)) kept.push(box);
  }

  return kept;
}
