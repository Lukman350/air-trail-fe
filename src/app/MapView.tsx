import { useEffect, useRef, useState } from 'react';
import { Cartesian3, Cartographic, Math as CesiumMath, type Cartesian2 } from '@cesium/core';
import { ScreenSpaceEventHandler, ScreenSpaceEventType } from '@cesium/engine';
import '@cesium/engine/Source/Widget/CesiumWidget.css';
import useMap from '@/shared/map/useMap';
import { panTo } from '@/shared/map/view';
import MapBalloon from '@/shared/map/MapBalloon';
import { aircraftLayer, nearLayer, useCat021 } from '@/features/traffic';
import { airportLayer, getAirportPosition, AirportBalloon, useAirport } from '@/features/airport';
import { pathLayer, RouteLegCard, routeLayer, selectPlane, useClickedPlane } from '@/features/flight';
import { measureLayer, useMeasure, type MeasurePoint } from '@/features/measure';
import { youLayer } from '@/features/nearby';
import { SigmetCard, sigmetLayer, useSigmets } from '@/features/weather';
import type { Airport } from '@/features/airport';
import type { RouteLeg } from '@/features/flight';
import type { Sigmet } from '@/features/weather';

type Picked = string | Airport | RouteLeg | Sigmet | undefined;

// Pixels around the mouse. Wider than the gaps in the dashed route line, which cannot be clicked.
const PICK_SIZE = 11;

// Metres above an airport from where the whole approach is in view
const REPLAY_HEIGHT = 50_000;

const isLeg = (picked: Picked): picked is RouteLeg => typeof picked === 'object' && 'from' in picked;
const isSigmet = (picked: Picked): picked is Sigmet => typeof picked === 'object' && 'areas' in picked;
const isAirport = (picked: Picked): picked is Airport => typeof picked === 'object' && !isLeg(picked) && !isSigmet(picked);

/** The clicked aircraft or airport itself, because the ground behind a flying aircraft can be far away; else the ground. */
function toMeasurePoint(picked: Picked, ground?: Cartesian3): MeasurePoint | undefined {
  if (isAirport(picked)) return { latitude: picked.latitude, longitude: picked.longitude };

  const aircraft = typeof picked === 'string' ? aircraftLayer.getPosition(picked) : undefined;
  const position = aircraft ?? ground;

  if (!position) return undefined;

  const { latitude, longitude } = Cartographic.fromCartesian(position);

  return {
    latitude: CesiumMath.toDegrees(latitude),
    longitude: CesiumMath.toDegrees(longitude),
    speed: aircraft && useCat021.getState().aircrafts[picked as string]?.current.speed,
  };
}

export default function MapView() {
  const mapElement = useRef<HTMLDivElement>(null);
  const { map, initMap } = useMap();
  const { airports } = useAirport();
  const [selectedAirport, setSelectedAirport] = useState<Airport>();
  // Only shown while the aircraft whose route it is stays selected
  const [selectedLeg, setSelectedLeg] = useState<{ leg: RouteLeg; position: Cartesian3; icaoAddress?: string }>();
  const [selectedSigmet, setSelectedSigmet] = useState<{ sigmet: Sigmet; position: Cartesian3 }>();
  // Not after it ended, or while the layer is off
  const sigmet = useSigmets((state) => state.sigmets?.find(({ raw }) => raw === selectedSigmet?.sigmet.raw));
  const icaoAddress = useClickedPlane((state) => state.plane?.icaoAddress);
  // A balloon would be in the way of the points to choose
  const balloonMap = useMeasure((state) => state.active) ? undefined : map;

  useEffect(() => {
    if (mapElement.current) initMap(mapElement.current);
  }, [initMap]);

  useEffect(() => {
    if (!map) return;

    const { scene } = map;

    for (const primitive of [...sigmetLayer.primitives, ...routeLayer.primitives, ...pathLayer.primitives, ...airportLayer.primitives, ...nearLayer.primitives, ...measureLayer.primitives, ...youLayer.primitives, ...aircraftLayer.primitives]) {
      if (!scene.primitives.contains(primitive)) scene.primitives.add(primitive);
    }

    // An aircraft's address, an airport, a leg of the route, a weather warning, or nothing
    const pick = (position: Cartesian2): Picked => {
      const top = scene.pick(position, PICK_SIZE, PICK_SIZE);

      if (!top || (top.id && !isSigmet(top.id))) return top?.id;

      // The flown path has no id, and lies on the route. A warning's area lies over airports and aircraft on the ground.
      const ids: Picked[] = scene.drillPick(position, 5, PICK_SIZE, PICK_SIZE).flatMap(({ id }) => id ?? []);
      return ids.find((id) => !isSigmet(id)) ?? ids[0];
    };
    const handler = new ScreenSpaceEventHandler(scene.canvas);

    handler.setInputAction(({ endPosition }: ScreenSpaceEventHandler.MotionEvent) => {
      const picked = pick(endPosition);

      scene.canvas.style.cursor = useMeasure.getState().active ? 'crosshair' : picked ? 'pointer' : '';
      aircraftLayer.setHovered(typeof picked === 'string' ? picked : undefined);
    }, ScreenSpaceEventType.MOUSE_MOVE);

    handler.setInputAction(({ position }: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = pick(position);

      const ray = map.camera.getPickRay(position);
      const ground = ray && scene.globe.pick(ray, scene);

      if (useMeasure.getState().active) {
        const point = toMeasurePoint(picked, ground);

        if (point) useMeasure.getState().add(point);
        return;
      }

      setSelectedAirport(isAirport(picked) ? picked : undefined);
      setSelectedSigmet(isSigmet(picked) && ground ? { sigmet: picked, position: ground } : undefined);
      setSelectedLeg(isLeg(picked) && ground ? { leg: picked, position: ground, icaoAddress: useClickedPlane.getState().plane?.icaoAddress } : undefined);

      if (typeof picked === 'string') {
        const plane = useCat021.getState().aircrafts[picked]?.current;

        if (plane) selectPlane(plane);
      } else if (isAirport(picked)) {
        useClickedPlane.getState().setFollowing(false);
        panTo(map, getAirportPosition(picked));
      }
    }, ScreenSpaceEventType.LEFT_CLICK);

    const removeArrange = [aircraftLayer, nearLayer, sigmetLayer].map((layer) => scene.preRender.addEventListener(layer.arrange));

    return () => {
      handler.destroy();
      removeArrange.forEach((remove) => remove());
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
      {balloonMap && selectedAirport && <AirportBalloon map={balloonMap} airport={selectedAirport} onReplay={() => showReplay(selectedAirport)} />}
      {balloonMap && selectedLeg && selectedLeg.icaoAddress === icaoAddress && (
        <MapBalloon map={balloonMap} position={selectedLeg.position}>
          <RouteLegCard leg={selectedLeg.leg} />
        </MapBalloon>
      )}
      {balloonMap && selectedSigmet && sigmet && (
        <MapBalloon map={balloonMap} position={selectedSigmet.position}>
          <SigmetCard sigmet={sigmet} />
        </MapBalloon>
      )}
    </div>
  );
}
