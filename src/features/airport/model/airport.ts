/** [latitude, longitude, IATA code, city, time zone] */
export type WorldAirport = [number, number, string, string, string];

export interface Airport {
  id: number;
  code: string;
  name: string;
  country: string;
  longitude: number;
  latitude: number;
  total_day_arrivals: number | null;
  total_day_departures: number | null;
  total_month_arrivals: number | null;
  total_month_departures: number | null;
  total_year_arrivals: number | null;
  total_year_departures: number | null;
  total_on_ground: number | null;
  status: string;
  city: string;
  volume: string;
  point_type: string;
  designator: string;
}
