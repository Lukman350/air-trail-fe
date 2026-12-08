import type { Airport } from '@/services/useAirport';
import { Card, CardContent, CardHeader } from './ui/card';
import type { FC } from 'react';

interface props {
  airport: Airport;
}

const LabelAirport: FC<props> = ({ airport }: props) => {
  if (airport)
    return (
      <Card className="w-[300px] max-w-[100vw] z-10">
        <CardHeader className="font-semibold text-blue-500">{airport.name}</CardHeader>
        <CardContent>
          <div className="flex text-xs flex-wrap [&>div]:w-1/2 [&>div]:border [&>div]:border-ring [&>div]:px-3 [&>div]:py-1 [&>div]:truncate [&>div:nth-child(odd)]:font-bold">
            <div>ICAO</div>
            <div>{airport.code}</div>
            <div>Longitude</div>
            <div>{airport.longitude}</div>
            <div>Latitude</div>
            <div>{airport.latitude}</div>
            <div>Total Day Arrival</div>
            <div>{airport.total_day_arrivals ? airport.total_day_arrivals : '-'}</div>
            <div>Total Day Departure</div>
            <div>{airport.total_day_departures ? airport.total_day_departures : '-'}</div>
            <div>Weather & Metar</div>
            <div>-</div>
          </div>
        </CardContent>
      </Card>
    );

  return <div></div>;
};

export default LabelAirport;
