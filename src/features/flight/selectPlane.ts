import useClickedPlane from './store/selection';
import usePlaneSheet from './store/sheet';
import { aircraftLayer } from '@/features/traffic';
import type { Cat021 } from '@/features/traffic/model/cat021';
import useMap from '@/shared/map/useMap';
import { panTo } from '@/shared/map/view';
import { flightLevelToMeters } from '@/shared/lib/geo';
import { getFlightId } from '@/features/filter/model/planeFilter';
import { Cartesian3 } from '@cesium/core';

/** Opens the details of a plane and centers it, zooming in when the map is further away than maxRange metres. */
export function selectPlane(plane: Cat021, maxRange?: number) {
  const { map } = useMap.getState();
  // A plane from a link can be selected before it is drawn
  const position = aircraftLayer.getPosition(plane.icaoAddress) ?? Cartesian3.fromDegrees(plane.longitude, plane.latitude, flightLevelToMeters(plane.flightLevel ?? 0));

  useClickedPlane.getState().setClickedPlane(plane);
  usePlaneSheet.getState().openSheet();
  if (map && !useClickedPlane.getState().following) panTo(map, position, maxRange);
}

// Keep the address bar a link to the selected plane
useClickedPlane.subscribe(({ plane }, { plane: previous }) => {
  const flightId = plane && getFlightId(plane);

  if (flightId === (previous && getFlightId(previous))) return;

  const url = new URL(window.location.href);

  if (flightId) url.searchParams.set('flight', flightId);
  else url.searchParams.delete('flight');

  window.history.replaceState(null, '', url);
});
