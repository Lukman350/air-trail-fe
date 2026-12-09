import type { BBox } from '@/hooks/useBBox';
import useBBox from '@/hooks/useBBox';
import useClickedPlane from '@/hooks/useClickedPlane';
import { WebSocketClient } from '@/utils/websocket_client';
import { create } from 'zustand';
import aircraftLayer from '@/lib/map/layer/aircraftLayer';
import { Cat021Interpolator } from '@/hooks/aircraftInterpolator';
import { loadPath, updatePath } from './flightPath';

type Cat021Message = Cat021 | { icaoAddress: string; delete: true };

interface Cat021State {
  aircrafts: Record<string, { cache?: Cat021; current: Cat021 }>;
  ws: WebSocketClient<BBox, Cat021Message | Cat021Message[]> | null;
  interpolator: Cat021Interpolator | null;
  updateAircrafts: (reports: Cat021[]) => void;
  remove: (index: string) => void;
  connect: () => void;
  disconnect: () => void;
  getBBox: () => BBox | null;
  cleanupOutsideBBox: (bbox: BBox) => void;
  startInterpolation: () => void;
  stopInterpolation: () => void;
}

export interface Cat021 {
  asterixType: string;
  sac: number;
  sic: number;
  sacSicName: string;
  systemTrackID: string;
  timeOfMessage: number;
  flightLevel: number;
  /** Squawk, such as "7700". Not in every report. */
  mode3A?: string | null;
  callsign: string;
  icaoAddress: string;
  speed: number;
  heading: number;
  firIcao: string;
  firName: string;
  fpDep: string;
  fpDest: string;
  fpRoute: string;
  aircraftType: string;
  registration: string;
  updateTimestamp: Date;
  updateDelete: string;
  coordinates: number[];
  latitude: number;
  longitude: number;
  /** Seen on the ground by the airport's ground radar. */
  onGround?: boolean;
  /** An airport vehicle, not an aircraft. */
  vehicle?: boolean;
  updateTimestampMs?: number;
  /** Age of the position when the server sent it. */
  positionAgeMs?: number;
  /** When the position was measured, on this browser's clock. */
  positionTimeMs?: number;
  /** Set when the backend stored this position as a point of the flight path. */
  pathTimeMs?: number;
}

const useCat021 = create<Cat021State>()((set, get) => ({
  aircrafts: {},
  ws: null,
  interpolator: null,
  updateAircrafts: (reports) => {
    const { aircrafts, interpolator } = get();
    const next = { ...aircrafts };

    for (const data of reports) {
      const prev = next[data.icaoAddress]?.current;

      // ignore duplicates or outdated data
      if (prev && new Date(data.updateTimestamp) <= new Date(prev.updateTimestamp)) continue;

      // Many reports leave the squawk out, and an emergency must not blink
      data.mode3A ??= prev?.mode3A;
      next[data.icaoAddress] = { cache: prev, current: data };
      interpolator?.updateAircraft(data.icaoAddress, data);

      // The interpolator moves known aircraft; only a new one has to be added here.
      if (!prev) aircraftLayer.put(data);
    }

    // One store update per batch, so React renders once
    set({ aircrafts: next });
  },
  remove: (icaoAddress: string) =>
    set((state) => {
      const { interpolator } = state;

      // Remove from map
      aircraftLayer.remove(icaoAddress);

      // Remove from interpolator
      if (interpolator) {
        interpolator.removeAircraft(icaoAddress);
      }

      // Remove from state
      const newAircrafts = { ...state.aircrafts };
      delete newAircrafts[icaoAddress];

      return { aircrafts: newAircrafts };
    }),
  connect: () => {
    if (get().ws) {
      return;
    }

    const protocol = import.meta.env.VITE_API_URL.startsWith('https') ? 'wss' : 'ws';
    const cat021Ws = new WebSocketClient<BBox, Cat021Message | Cat021Message[]>(`${protocol}://${import.meta.env.VITE_APP_DOMAIN}/ws/cat021-track`, {
      onOpen: () => {
        console.log('[Cat021 Service] Connected successfully');
        get().startInterpolation();
        loadPath();
      },
      onMessage: onMessageReceived,
      onError: (e) => console.error('[Cat021] WebSocket error', e.timeStamp),
      onClose: (e) => {
        console.log('[Cat021] Disconnected', e.code, e.reason);
        get().stopInterpolation();
      },
      reconnect: true,
      reconnectInterval: 5000,
      maxRetries: Infinity,
    });

    set({ ws: cat021Ws });
  },
  disconnect: () => {
    const { ws, interpolator } = get();
    if (ws) {
      ws.close();
    }

    if (interpolator) {
      interpolator.stop();
      interpolator.clear();
    }

    set({ ws: null });
  },
  getBBox: () => {
    const { bbox } = useBBox.getState();

    return bbox;
  },
  cleanupOutsideBBox: (bbox: BBox) => {
    set((state) => {
      const filtered: typeof state.aircrafts = {};
      Object.entries(state.aircrafts).forEach(([icao, { current }]) => {
        if (current.latitude >= bbox.minLat && current.latitude <= bbox.maxLat && current.longitude >= bbox.minLon && current.longitude <= bbox.maxLon) {
          filtered[icao] = state.aircrafts[icao];
        }
      });
      return { aircrafts: filtered };
    });
  },

  startInterpolation: () => {
    const { interpolator } = get();

    if (interpolator) {
      console.log('[Cat021Interpolator] Already running');
      return;
    }

    // Create new interpolator
    const newInterpolator = new Cat021Interpolator({ animateGround: false });

    // After a reconnect, aircraft that are gone must time out too
    for (const [icaoAddress, { current }] of Object.entries(get().aircrafts)) {
      newInterpolator.updateAircraft(icaoAddress, current);
    }

    // Start interpolation with callback to move the aircraft on the map
    newInterpolator.start((icaoAddress, interpolatedData) => {
      const { aircrafts } = get();
      const aircraftData = aircrafts[icaoAddress];

      if (!aircraftData) return;

      aircraftLayer.put({ ...aircraftData.current, ...interpolatedData });
    }, get().remove);

    set({ interpolator: newInterpolator });
    console.log('[Cat021Interpolator] Started successfully');
  },

  stopInterpolation: () => {
    const { interpolator } = get();

    if (interpolator) {
      interpolator.stop();
      console.log('[Cat021Interpolator] Stopped');
      set({ interpolator: null });
    }
  },
}));

useCat021.subscribe(({ aircrafts }) => {
  const { setClickedPlane, plane } = useClickedPlane.getState();

  if (plane) {
    const latestPlane = aircrafts[plane.icaoAddress];

    if (latestPlane) setClickedPlane(latestPlane.current);
  }
});

const onMessageReceived = (message: Cat021Message | Cat021Message[]) => {
  const { updateAircrafts, remove } = useCat021.getState();
  const reports: Cat021[] = [];

  // An older backend sends one aircraft per message
  for (const data of [message].flat()) {
    if ('delete' in data) remove(data.icaoAddress);
    // An age instead of a timestamp, so a wrong browser clock does not move aircraft
    else reports.push({ ...data, positionTimeMs: Date.now() - (data.positionAgeMs ?? 0) });
  }

  updateAircrafts(reports);
  reports.forEach((report) => updatePath(report, useCat021.getState().interpolator?.getDelay(report.icaoAddress) ?? 0));
};

export default useCat021;
