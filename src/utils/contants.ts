import FilterPanel from '@/components/FilterPanel';
import LayerControls from '@/components/LayerControls';
import PlaybackPanel from '@/components/PlaybackPanel';
import type { IPanel } from '@/hooks/usePanel';
import { Filter, History, Layers } from 'lucide-react';

export const SVG_CACHE = new Map<string, string>();
export const PANEL_LIST: IPanel[] = [
  {
    id: 1,
    title: 'Layer Controls',
    opened: false,
    children: LayerControls,
    icon: Layers,
  },
  {
    id: 2,
    title: 'Filter',
    opened: false,
    children: FilterPanel,
    icon: Filter,
  },
  {
    id: 3,
    title: 'Playback',
    opened: false,
    children: PlaybackPanel,
    icon: History,
  },
];
