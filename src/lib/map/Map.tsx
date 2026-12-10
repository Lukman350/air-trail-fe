import { useEffect, useRef, useState } from 'react';
import type { Cartesian2 } from '@cesium/core';
import { ScreenSpaceEventHandler, ScreenSpaceEventType } from '@cesium/engine';
import '@cesium/engine/Source/Widget/CesiumWidget.css';
import useMap from '@/shared/map/useMap';
import { panTo } from '@/shared/map/view';
import aircraftLayer from './layer/aircraftLayer';
import airportLayer, { getAirportPosition } from './layer/airportLayer';
import pathLayer from './layer/pathLayer';
import routeLayer from './layer/routeLayer';
import AirportBalloon from '@/components/AirportBalloon';
import useCat021 from '@/services/useCat021';
import { selectPlane } from '@/services/selectPlane';
import useClickedPlane from '@/hooks/useClickedPlane';
import useAirport, { type Airport } from '@/services/useAirport';

export default function Map() {
  const mapElement = useRef<HTMLDivElement>(null);
  const { map, initMap } = useMap();
  const { airports } = useAirport();
  const [selectedAirport, setSelectedAirport] = useState<Airport>();

  useEffect(() => {
    if (mapElement.current) initMap(mapElement.current);
  }, [initMap]);

  useEffect(() => {
    if (!map) return;

    const { scene } = map;

    for (const primitive of [...routeLayer.primitives, ...pathLayer.primitives, ...airportLayer.primitives, ...aircraftLayer.primitives]) {
      if (!scene.primitives.contains(primitive)) scene.primitives.add(primitive);
    }

    // An aircraft's address, an airport, or nothing
    const pick = (position: Cartesian2): string | Airport | undefined => scene.pick(position)?.id;
    const handler = new ScreenSpaceEventHandler(scene.canvas);

    handler.setInputAction(({ endPosition }: ScreenSpaceEventHandler.MotionEvent) => {
      const picked = pick(endPosition);

      scene.canvas.style.cursor = picked ? 'pointer' : '';
      aircraftLayer.setHovered(typeof picked === 'string' ? picked : undefined);
    }, ScreenSpaceEventType.MOUSE_MOVE);

    handler.setInputAction(({ position }: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = pick(position);

      setSelectedAirport(typeof picked === 'object' ? picked : undefined);

      if (typeof picked === 'string') {
        const plane = useCat021.getState().aircrafts[picked]?.current;

        if (plane) selectPlane(plane);
      } else if (picked) {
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

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <div ref={mapElement} className="size-full" />
      {map && selectedAirport && <AirportBalloon map={map} airport={selectedAirport} />}
    </div>
  );
}
