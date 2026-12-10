import { useEffect, useRef } from 'react';
import { SceneTransforms, type CesiumWidget } from '@cesium/engine';
import LabelAirport from './LabelAirport';
import type { Airport } from '@/services/useAirport';
import { getAirportPosition } from '@/lib/map/layer/airportLayer';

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

      // Above the icon, else below it, else at the top of the screen
      const height = element.current.offsetHeight;
      const above = point.y - 15 - height;
      const below = point.y + 15;
      const top = above >= 0 ? above : below + height <= window.innerHeight ? below : 0;
      element.current.style.transform = `translate(${point.x}px, ${top}px) translate(-50%, 0)`;
    });

    map.scene.requestRender();

    return removeListener;
  }, [map, airport]);

  return (
    <div ref={element} className="absolute left-0 top-0 z-20">
      <LabelAirport airport={airport} />
    </div>
  );
}
