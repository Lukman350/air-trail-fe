import { FilterPanel } from '@/features/filter';
import { LayerControls } from '@/features/layers';
import { PlaybackPanel } from '@/features/playback';
import type { IPanel } from '@/app/panels/usePanel';
import { Filter, History, Layers } from 'lucide-react';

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
