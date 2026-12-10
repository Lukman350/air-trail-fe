import { connectTraffic, EmergencyAlert } from '@/features/traffic';
import { useEffect } from 'react';
import './sync';
import { ButtonLocate, PlaneSheet } from '@/features/flight';
import { Button } from '@/shared/ui/button';
import { Search } from '@/features/search';
import { useAirport } from '@/features/airport';
import usePanel from '@/app/panels/usePanel';
import Panel from '@/app/panels/Panel';
import MapView from './MapView';

function App() {
  const { fetchAirport } = useAirport();
  const { panels, togglePanel } = usePanel();

  useEffect(() => {
    connectTraffic();
  }, []);

  useEffect(() => {
    fetchAirport();
  }, [fetchAirport]);

  return (
    <>
      <MapView />
      <Search />
      <EmergencyAlert />
      <ButtonLocate />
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
