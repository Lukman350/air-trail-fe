import useClickedPlane from '@/hooks/useClickedPlane';
import { BoundingSphere, Cartesian2, Cartesian3, HeadingPitchRange, Matrix4, Rectangle } from '@cesium/core';
import { Transforms, type CesiumWidget } from '@cesium/engine';

export const IndonesiaBound = Rectangle.fromDegrees(85, -20, 145, 20);

/** The current viewing angle, and the distance to the middle of the screen. */
function getOffset({ scene, camera }: CesiumWidget, maxRange = Infinity) {
  const { clientWidth, clientHeight } = scene.canvas;
  const center = camera.pickEllipsoid(new Cartesian2(clientWidth / 2, clientHeight / 2));
  const range = center ? Cartesian3.distance(camera.positionWC, center) : camera.positionCartographic.height;

  return new HeadingPitchRange(camera.heading, camera.pitch, Math.min(range, maxRange));
}

/** Centers a position without changing the viewing angle. Zooms in when further away than maxRange metres. */
export function panTo(map: CesiumWidget, target: Cartesian3, maxRange?: number) {
  map.camera.flyToBoundingSphere(new BoundingSphere(target, 0), { duration: 1, offset: getOffset(map, maxRange) });
}

// The map whose camera is tied to the selected plane
let followingMap: CesiumWidget | undefined;

/** Keeps the camera on a moving position. The user can still zoom and turn around it. */
export function follow(map: CesiumWidget, position: Cartesian3) {
  const { camera } = map;

  if (!followingMap) camera.cancelFlight();

  // While tied to a position, camera.position is relative to it
  const offset = followingMap ? camera.position.clone() : getOffset(map);

  camera.lookAtTransform(Transforms.eastNorthUpToFixedFrame(position), offset);
  followingMap = map;
}

useClickedPlane.subscribe(({ following }) => {
  if (following || !followingMap) return;

  followingMap.camera.lookAtTransform(Matrix4.IDENTITY);
  followingMap = undefined;
});
