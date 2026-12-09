import useCat021 from '@/services/useCat021';
import { useEffect } from 'react';
import ButtonLocate from '@/components/ButtonLocate';
import { Button } from '@/components/ui/button';
import Search from '@/components/Search';
import EmergencyAlert from '@/components/EmergencyAlert';
import PlaneSheet from '@/components/PlaneSheet';
import useAirport from '@/services/useAirport';
import usePanel from '@/hooks/usePanel';
import Panel from '@/components/Panel';
import Map from './lib/map/Map';

function App() {
  const connect = useCat021((state) => state.connect);
  const { fetchAirport } = useAirport();
  const { panels, togglePanel } = usePanel();

  useEffect(() => {
    connect();
  }, [connect]);

  useEffect(() => {
    fetchAirport();
  }, [fetchAirport]);

  return (
    <>
      <Map />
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
