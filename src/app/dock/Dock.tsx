import { useRef } from 'react';
import { Bell, Filter, History, Info, Layers, Navigation, type LucideIcon } from 'lucide-react';
import { t } from '@/shared/lib/i18n';
import { useDock, type DockId } from '@/shared/lib/dock';
import useMediaQuery, { DESKTOP } from '@/shared/lib/useMediaQuery';
import { Popover, PopoverAnchor, PopoverContent } from '@/shared/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/shared/ui/sheet';
import { useCat021, useStreamStatus } from '@/features/traffic';
import { AlertsPanel } from '@/features/alerts';
import { FilterPanel } from '@/features/filter';
import { LayerControls } from '@/features/layers';
import { NearbyPanel } from '@/features/nearby';
import { PlaybackBar, PlaybackPanel, usePlayback } from '@/features/playback';
import { usePlaneSheet } from '@/features/flight';
import About from '../About';
import DockPanel from './DockPanel';

const PANELS: Record<DockId, { title: string; icon: LucideIcon; Content: () => React.JSX.Element }> = {
  filter: { title: t('Filter'), icon: Filter, Content: FilterPanel },
  layer: { title: t('Layers'), icon: Layers, Content: LayerControls },
  playback: { title: t('Playback'), icon: History, Content: PlaybackPanel },
  alerts: { title: t('Alerts'), icon: Bell, Content: AlertsPanel },
  // Opened by the button on the map
  nearby: { title: t('Aircraft near me'), icon: Navigation, Content: NearbyPanel },
  about: { title: t('About Air Trail'), icon: Info, Content: About },
};

const STATUS = { connecting: t('Connecting'), live: t('Live'), delayed: t('Delayed'), lost: t('Offline') };

const BUTTONS: DockId[] = ['filter', 'layer', 'playback', 'alerts'];

/** The controls at the bottom of the map: the live count, and the buttons that open each panel above it. */
export default function Dock() {
  const { open, toggle, close } = useDock();
  const desktop = useMediaQuery(DESKTOP);
  const sheetOpen = usePlaneSheet((state) => state.open);
  const live = useCat021((state) => Object.values(state.aircrafts).filter(({ current }) => !current.vehicle).length);
  const status = useStreamStatus();
  const playbackActive = usePlayback((state) => state.active);
  const dock = useRef<HTMLDivElement>(null);
  const panel = open && PANELS[open];

  // On a phone the plane sheet takes the bottom of the screen
  if (!desktop && sheetOpen) return null;

  const button = (id: DockId, withText: boolean) => {
    const { title, icon: Icon } = PANELS[id];
    return (
      <button
        key={id}
        type="button"
        aria-label={title}
        aria-expanded={open === id}
        className={`flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-sm transition-colors hover:bg-sea ${open === id ? 'bg-sea font-medium' : ''}`}
        onClick={() => toggle(id)}
      >
        <Icon className="size-4" aria-hidden />
        {withText && <span className="hidden md:inline">{title}</span>}
      </button>
    );
  };

  return (
    // Centred in the map that is left beside the plane panel
    <div className={`pointer-events-none absolute bottom-6 left-0 z-[1000] flex justify-center px-4 ${desktop && sheetOpen ? 'right-96' : 'right-0'}`}>
      <Popover open={desktop && !!panel} onOpenChange={(isOpen) => !isOpen && close()}>
        <PopoverAnchor asChild>
          <div ref={dock} className="pointer-events-auto">
            {playbackActive ? (
              <PlaybackBar />
            ) : (
              <div className="flex items-center gap-1 rounded-full border border-line bg-white p-1 shadow-lg">
                <span className="flex h-9 items-center gap-2 rounded-full bg-ink px-3 text-sm font-medium text-white">
                  <span className={`size-1.5 rounded-full ${status === 'live' ? 'bg-signal' : 'bg-white/50'}`} aria-hidden />
                  {STATUS[status]} {(status === 'live' || status === 'delayed') && <span className="font-mono">{live}</span>}
                </span>
                {BUTTONS.map((id) => button(id, true))}
                {button('about', false)}
              </div>
            )}
          </div>
        </PopoverAnchor>
        {panel && (
          <PopoverContent
            side="top"
            sideOffset={10}
            className="z-[1001] max-h-[70vh] w-[min(400px,calc(100vw-2rem))] overflow-y-auto border-line [scrollbar-width:thin]"
            // A click on the dock goes to its buttons, which toggle the panel themselves
            onInteractOutside={(event) => dock.current?.contains(event.target as Node) && event.preventDefault()}
          >
            <DockPanel title={panel.title}>
              <panel.Content />
            </DockPanel>
          </PopoverContent>
        )}
      </Popover>

      {!desktop && (
        <Sheet open={!!panel} onOpenChange={(isOpen) => !isOpen && close()} modal={false}>
          <SheetContent side="bottom" className="z-[1001] max-h-[85vh] overflow-y-auto rounded-t-xl border-line p-4">
            <SheetHeader className="p-0">
              <SheetTitle className="text-sm">{panel && panel.title}</SheetTitle>
            </SheetHeader>
            {panel && <panel.Content />}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
