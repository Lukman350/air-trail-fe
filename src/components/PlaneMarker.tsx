import { Marker, Polyline, Tooltip, useMap } from 'react-leaflet';
import { createSvgIconFromICAO } from '@/utils/create_svg';
import type { Cat021 } from '@/services/useCat021';
import { useEffect, useRef, useState } from 'react';
import { DivIcon, type LatLngExpression, type Marker as LeafletMarker, type LeafletMouseEvent } from 'leaflet';
import { onPlaneClicked } from '@/utils/events';
import type { Airport } from '@/services/useAirport';
import useWaypoint from '@/hooks/useWaypoint';
import useClickedPlane from '@/hooks/useClickedPlane';
import { destinationPoint, lerp } from '@/utils/helper';
// import usePlaneSheet from '@/hooks/usePlaneSheet';

interface PlaneMarkerProps {
  aircraft: Cat021;
  cache?: Cat021;
  srcAirport?: Airport;
  dstAirport?: Airport;
  size?: number;
}

const getDestination = (aircraft: Cat021, dstAirport?: Airport): LatLngExpression[] | undefined => {
  const result: LatLngExpression[] = [{ lat: aircraft.latitude, lng: aircraft.longitude }];

  if (aircraft.fpRoute) {
    const { waypoints } = useWaypoint.getState();

    const routes = aircraft.fpRoute.trim().split(' ');
    for (const route of routes) {
      if (route === 'DCT') continue;
      const waypoint = waypoints.find((w) => w.name === route);
      if (waypoint) result.push({ lat: waypoint.latitude, lng: waypoint.longitude });
    }
  } else if (aircraft.callsign) {
    //     const { fetchAftn, aftn } = usePlaneSheet.getState();
    // //     [
    // //     {
    // //         "datetime": "2025-10-21 02:10:39",
    // //         "registration": "9VOFA",
    // //         "departure": "WSSS",
    // //         "destination": "YSSY",
    // //         "duration": "0650",
    // //         "raw": "\u0001NDP1187 220215      FF WRRRYAYD 220215 WSSSZPZX \u0002DEP-TGW22/A0147-WSSS0215-YSSY-DOF/251022)\u0003",
    // //         "dof": "251022",
    // //         "etaProgress": 11,
    // //         "message_type": "DEP",
    // //         "call_sign": "TGW22",
    // //         "aircraft_type": "B788",
    // //         "departure_time": "0207",
    // //         "destination_time": "0215",
    // //         "schedule_departure_utc": "2025-10-22T02:07:39Z",
    // //         "schedule_destination_utc": "2025-10-22T08:57:39Z",
    // //         "actual_departure_utc": "2025-10-22T02:15:00Z",
    // //         "departure_airport": {
    // //             "city": "CHANGI INTL",
    // //             "country": "Singapore",
    // //             "airport_name": "CHANGI INTL"
    // //         },
    // //         "destination_airport": {
    // //             "city": "SYDNEY INTL",
    // //             "country": "Australia",
    // //             "airport_name": "SYDNEY INTL"
    // //         }
    // //     }
    // // ]
    //     fetchAftn(aircraft.callsign)
    //       .then(() => {
    //         const { } = aftn.
    //       })
    //       .catch(() => console.warn('Failed to fetch AFTN data for', aircraft.callsign));
  }

  if (dstAirport) {
    result.push({
      lat: dstAirport.latitude,
      lng: dstAirport.longitude,
    });
  }

  return result;
};

export default function PlaneMarker({ aircraft, cache, srcAirport, dstAirport, size = 1 }: PlaneMarkerProps) {
  const map = useMap();
  const markerRef = useRef<LeafletMarker | null>(null);
  const rafRef = useRef<number>(null);
  const [icon, setIcon] = useState<DivIcon>();
  const [positions, setPositions] = useState<LatLngExpression[]>([]);
  const { plane: clickedPlane } = useClickedPlane();

  useEffect(() => {
    if (srcAirport) {
      setPositions([
        {
          lat: srcAirport.latitude,
          lng: srcAirport.longitude,
        },
      ]);
    }
  }, []);

  useEffect(() => {
    createSvgIconFromICAO(aircraft.icaoAddress, aircraft.aircraftType ? aircraft.aircraftType : '', clickedPlane, {
      size,
      rotate: aircraft.heading ?? 0,
    }).then(setIcon);
  }, [aircraft.aircraftType, aircraft.callsign, aircraft.heading, aircraft.icaoAddress, clickedPlane, size]);

  useEffect(() => {
    if (!markerRef.current || !cache) return;

    const marker = markerRef.current;
    const prev = { lat: cache.latitude, lng: cache.longitude };
    const next = { lat: aircraft.latitude, lng: aircraft.longitude };

    // ignore invalid or same-point updates
    if (Number.isNaN(prev.lat) || Number.isNaN(prev.lng) || Number.isNaN(next.lat) || Number.isNaN(next.lng) || (prev.lat === next.lat && prev.lng === next.lng)) {
      return;
    }

    const prevTs = new Date(cache.updateTimestamp).getTime();
    const nextTs = new Date(aircraft.updateTimestamp).getTime();
    const duration = Math.max(nextTs - prevTs, 10000); // expected 10s updates
    // const duration = Math.min(delta * 0.85, 9000); // smooth glide (~85%)
    // const startTime = performance.now();

    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    let start: number | null = null;
    const animate = (now: number) => {
      if (!start) start = now;
      const elapsed = now - start;
      const t = Math.min(elapsed / duration, 1);

      const lat = lerp(prev.lat, next.lat, t);
      const lng = lerp(prev.lng, next.lng, t);

      setPositions((p) => [...p, { lat, lng }]);

      marker.setLatLng([lat, lng]);

      // smooth rotation
      // const el = marker.getElement()?.firstElementChild as HTMLElement | null;
      // if (el && typeof aircraft.heading === 'number') {
      //   // Reset existing transform, then apply rotation
      //   el.style.transform = `rotate(${aircraft.heading}deg)`;
      //   el.style.transformOrigin = 'center';
      // }

      // after finishing interpolation → predict short term motion
      if (t >= 1) {
        const sinceLastUpdate = Date.now() - nextTs;
        console.log('sinceLastUpdate', sinceLastUpdate);
        //         now 1761217702124 nextTs 1761217353169
        // PlaneMarker.tsx:152 sinceLastUpdate 439680
        const maxPredict = 10000; // predict up to 2s
        console.log(sinceLastUpdate < maxPredict);
        if (sinceLastUpdate < maxPredict && aircraft.speed && aircraft.heading) {
          const speedMps = aircraft.speed * 0.514444; // knots → m/s
          const distance = speedMps * (sinceLastUpdate / 1000);
          const [predLat, predLng] = destinationPoint(next.lat, next.lng, aircraft.heading, distance);
          console.log('[predLat, pedLng]', predLat, predLng);
          marker.setLatLng([predLat, predLng]);
        }
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [aircraft, cache]);

  return icon ? (
    <>
      <Marker
        ref={markerRef}
        position={[aircraft.latitude, aircraft.longitude]}
        icon={icon}
        eventHandlers={{
          click: (event: LeafletMouseEvent) => {
            map.flyTo([aircraft.latitude, aircraft.longitude], 10, {
              animate: true,
              duration: 1.5,
            });
            onPlaneClicked(event, aircraft);
          },
        }}
      >
        <Tooltip direction="top">
          <strong>{aircraft.callsign}</strong>
        </Tooltip>
      </Marker>

      {clickedPlane?.icaoAddress === aircraft.icaoAddress && (
        <>
          <Polyline positions={positions} color="#22c55e" />
          <Polyline positions={getDestination(aircraft, dstAirport) || []} color="#64748b" />
        </>
      )}
    </>
  ) : null;
}
