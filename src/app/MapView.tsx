import { useEffect, useRef, useState } from 'react';
import { Cartesian3, type Cartesian2 } from '@cesium/core';
import { ScreenSpaceEventHandler, ScreenSpaceEventType } from '@cesium/engine';
import '@cesium/engine/Source/Widget/CesiumWidget.css';
import useMap from '@/shared/map/useMap';
import { panTo } from '@/shared/map/view';
import MapBalloon from '@/shared/map/MapBalloon';
import { aircraftLayer, useCat021 } from '@/features/traffic';
import { airportLayer, getAirportPosition, AirportBalloon, useAirport } from '@/features/airport';
import { pathLayer, RouteLegCard, routeLayer, selectPlane, useClickedPlane } from '@/features/flight';
import type { Airport } from '@/features/airport';
import type { RouteLeg } from '@/features/flight';

type Picked = string | Airport | RouteLeg | undefined;

// Pixels around the mouse. Wider than the gaps in the dashed route line, which cannot be clicked.
const PICK_SIZE = 11;

// Metres above an airport from where the whole approach is in view
const REPLAY_HEIGHT = 50_000;

const isLeg = (picked: Picked): picked is RouteLeg => typeof picked === 'object' && 'from' in picked;

export default function MapView() {
  const mapElement = useRef<HTMLDivElement>(null);
  const { map, initMap } = useMap();
  const { airports } = useAirport();
  const [selectedAirport, setSelectedAirport] = useState<Airport>();
  // Only shown while the aircraft whose route it is stays selected
  const [selectedLeg, setSelectedLeg] = useState<{ leg: RouteLeg; position: Cartesian3; icaoAddress?: string }>();
  const icaoAddress = useClickedPlane((state) => state.plane?.icaoAddress);

  useEffect(() => {
    if (mapElement.current) initMap(mapElement.current);
  }, [initMap]);

  useEffect(() => {
    if (!map) return;

    const { scene } = map;

    for (const primitive of [...routeLayer.primitives, ...pathLayer.primitives, ...airportLayer.primitives, ...aircraftLayer.primitives]) {
      if (!scene.primitives.contains(primitive)) scene.primitives.add(primitive);
    }

    // An aircraft's address, an airport, a leg of the route, or nothing
    const pick = (position: Cartesian2): Picked => {
      const top = scene.pick(position, PICK_SIZE, PICK_SIZE);

      // The flown path has no id, and lies on the route
      return top && !top.id ? scene.drillPick(position, 5, PICK_SIZE, PICK_SIZE).find(({ id }) => id)?.id : top?.id;
    };
    const handler = new ScreenSpaceEventHandler(scene.canvas);

    handler.setInputAction(({ endPosition }: ScreenSpaceEventHandler.MotionEvent) => {
      const picked = pick(endPosition);

      scene.canvas.style.cursor = picked ? 'pointer' : '';
      aircraftLayer.setHovered(typeof picked === 'string' ? picked : undefined);
    }, ScreenSpaceEventType.MOUSE_MOVE);

    handler.setInputAction(({ position }: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = pick(position);

      const ray = map.camera.getPickRay(position);
      const ground = ray && scene.globe.pick(ray, scene);

      setSelectedAirport(typeof picked === 'object' && !isLeg(picked) ? picked : undefined);
      setSelectedLeg(isLeg(picked) && ground ? { leg: picked, position: ground, icaoAddress: useClickedPlane.getState().plane?.icaoAddress } : undefined);

      if (typeof picked === 'string') {
        const plane = useCat021.getState().aircrafts[picked]?.current;

        if (plane) selectPlane(plane);
      } else if (picked && !isLeg(picked)) {
        useClickedPlane.getState().setFollowing(false);
        panTo(map, getAirportPosition(picked));
      }
    }, ScreenSpaceEventType.LEFT_CLICK);

    const removeArrange = scene.preRender.addEventListener(aircraftLayer.arrange);

    return () => {
      handler.destroy();
      removeArrange();
    };
  }, [map]);

  useEffect(() => {
    if (airports) airportLayer.setAirports(airports);
  }, [airports]);

  // Out of the way of the aircraft that is played back, and far enough up to see it come and go
  const showReplay = ({ longitude, latitude }: Airport) => {
    setSelectedAirport(undefined);
    map?.camera.flyTo({ destination: Cartesian3.fromDegrees(longitude, latitude, REPLAY_HEIGHT), duration: 1 });
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <div ref={mapElement} className="size-full" />
      {map && selectedAirport && <AirportBalloon map={map} airport={selectedAirport} onReplay={() => showReplay(selectedAirport)} />}
      {map && selectedLeg && selectedLeg.icaoAddress === icaoAddress && (
        <MapBalloon map={map} position={selectedLeg.position}>
          <RouteLegCard leg={selectedLeg.leg} />
        </MapBalloon>
      )}
    </div>
  );
}
