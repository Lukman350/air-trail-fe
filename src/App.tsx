import useCat021 from '@/services/useCat021';
import { useEffect } from 'react';
import ButtonLocate from '@/components/ButtonLocate';
import { Button } from '@/components/ui/button';
import Search from '@/components/Search';
import PlaneSheet from '@/components/PlaneSheet';
import useAirport from '@/services/useAirport';
import usePanel from '@/hooks/usePanel';
import Panel from '@/components/Panel';
import Map from './lib/map/Map';

function App() {
  const connect = useCat021((state) => state.connect);
  // const bbox = useBBox((state) => state.bbox);
  // const layerControl = useLayer();
  const { fetchAirport } = useAirport();
  const { panels, togglePanel } = usePanel();

  useEffect(() => {
    connect();
  }, [connect]);

  useEffect(() => {
    fetchAirport();
  }, [fetchAirport]);

  // useEffect(() => {
  //   const { bbox } = useBBox.getState();
  //   const { cleanupOutsideBBox, ws } = useCat021.getState();

  //   if (bbox) {
  //     cleanupOutsideBBox(bbox);
  //     ws?.send(bbox); // notify backend of new area
  //   }
  // }, [useBBox((s) => s.bbox)]);

  // const aircrafts = useMemo(() => {
  //   if (!cat021.aircrafts) return [];

  //   const allAircrafts = Object.values(cat021.aircrafts);
  //   if (!bbox) return allAircrafts;

  //   return allAircrafts.filter(({ current }) => {
  //     return current.latitude >= bbox.minLat && current.latitude <= bbox.maxLat && current.longitude >= bbox.minLon && current.longitude <= bbox.maxLon;
  //   });
  // }, [cat021.aircrafts, bbox]);

  return (
    <>
      <Map />
      <Search />
      <ButtonLocate />
      {/* <MapContainer
        center={[-0.7893, 113.9213]}
        minZoom={2}
        zoom={5.15}
        scrollWheelZoom={true}
        className="h-screen w-screen relative"
        fadeAnimation
        zoomSnap={0.25}
        zoomControl={false}
        worldCopyJump={false}
        maxBoundsViscosity={1.0}
        maxBounds={[
          [-90, -180],
          [90, 180],
        ]}
        doubleClickZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          zIndex={0}
        />
        <ScaleControl position="topright" />
        <MapEvents />
        {layerControl.planeLayer &&
          Object.values(aircrafts).map(({ current, cache }) => (
            <PlaneMarker
              key={current.icaoAddress}
              aircraft={current}
              cache={cache}
              size={40}
              srcAirport={airports?.find((a) => current.fpDep === a.code)}
              dstAirport={airports?.find((a) => current.fpDest === a.code)}
            />
          ))}
        {layerControl.airportLayer &&
          airports?.map((airport) => (
            <Marker key={airport.id} position={[airport.latitude, airport.longitude]}>
              <Popup>{airport.name}</Popup>
            </Marker>
          ))}
        <ButtonLocate />
      </MapContainer> */}
      {/* Layer controls */}
      <div className="relative">
        <div className="absolute left-4 bottom-6 shadow-lg z-[1000]">
          <div className="flex md:w-14 flex-col gap-2 rounded bg-background">
            {panels.map((panel) => (
              <Button key={panel.id} variant="ghost" className="cursor-pointer" aria-label={panel.title} title={panel.title} onClick={() => togglePanel(panel)}>
                <panel.icon />
              </Button>
            ))}
          </div>
        </div>

        {panels.map((panel) => (
          <Panel key={panel.id} panel={panel} />
        ))}

        <PlaneSheet />
      </div>
    </>
  );
}

export default App;
