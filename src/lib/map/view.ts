import { BoundingSphere, Cartesian2, Cartesian3, HeadingPitchRange, Rectangle } from '@cesium/core';
import type { CesiumWidget } from '@cesium/engine';

export const IndonesiaBound = Rectangle.fromDegrees(85, -20, 145, 20);

/** Centers a position without changing the zoom level or the viewing angle. */
export function panTo({ scene, camera }: CesiumWidget, target: Cartesian3) {
  const { clientWidth, clientHeight } = scene.canvas;
  const center = camera.pickEllipsoid(new Cartesian2(clientWidth / 2, clientHeight / 2));
  const range = center ? Cartesian3.distance(camera.positionWC, center) : camera.positionCartographic.height;

  camera.flyToBoundingSphere(new BoundingSphere(target, 0), {
    duration: 1,
    offset: new HeadingPitchRange(camera.heading, camera.pitch, range),
  });
}
