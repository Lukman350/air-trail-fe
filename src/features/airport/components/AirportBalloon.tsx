import { useEffect, useRef } from 'react';
import { SceneTransforms, type CesiumWidget } from '@cesium/engine';
import AirportCard from './AirportCard';
import type { Airport } from '../model/airport';
import { getAirportPosition } from '../map/airportLayer';

// The search bar covers the top of the screen, and the dock the bottom
const TOP = 72;
const BOTTOM = 88;

interface Props {
  map: CesiumWidget;
  airport: Airport;
}

/** Airport details above the airport's icon, following it while the map moves. */
export default function AirportBalloon({ map, airport }: Props) {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const position = getAirportPosition(airport);

    const removeListener = map.scene.postRender.addEventListener(() => {
      const point = SceneTransforms.worldToWindowCoordinates(map.scene, position);

      if (!element.current || !point) return;

      // Above the icon, else below it, else under the search bar
      const height = element.current.offsetHeight;
      const above = point.y - 15 - height;
      const below = point.y + 15;
      const top = above >= TOP ? above : below + height <= window.innerHeight - BOTTOM ? below : TOP;
      element.current.style.transform = `translate(${point.x}px, ${top}px) translate(-50%, 0)`;
    });

    map.scene.requestRender();

    return removeListener;
  }, [map, airport]);

  return (
    <div ref={element} className="absolute left-0 top-0 z-20">
      <AirportCard airport={airport} />
    </div>
  );
}
