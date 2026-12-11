import { useMemo } from 'react';
import type { CesiumWidget } from '@cesium/engine';
import MapBalloon from '@/shared/map/MapBalloon';
import AirportCard from './AirportCard';
import type { Airport } from '../model/airport';
import { getAirportPosition } from '../map/airportLayer';

/** Airport details above the airport's icon. */
export default function AirportBalloon({ map, airport }: { map: CesiumWidget; airport: Airport }) {
  const position = useMemo(() => getAirportPosition(airport), [airport]);

  return (
    <MapBalloon map={map} position={position}>
      <AirportCard airport={airport} />
    </MapBalloon>
  );
}
