import { WebSocketClient } from '@/shared/api/websocket';
import { loadPath, updatePath } from '@/features/flight';
import type { BBox, Cat021, Cat021Message } from './model/cat021';
import type { StreamTimes } from './model/streamStatus';
import useCat021 from './store';

let ws: WebSocketClient<BBox, Cat021Message | Cat021Message[]> | null = null;
let times: StreamTimes | null = null;

/** When the stream was opened and last sent something; null without one, as in playback. */
export const getStreamTimes = () => times;

function onMessageReceived(message: Cat021Message | Cat021Message[]) {
  const { updateAircrafts, remove } = useCat021.getState();
  const reports: Cat021[] = [];

  if (times) times.messageAt = Date.now();

  // An older backend sends one aircraft per message
  for (const data of [message].flat()) {
    if ('delete' in data) remove(data.icaoAddress);
    // An age instead of a timestamp, so a wrong browser clock does not move aircraft
    else reports.push({ ...data, positionTimeMs: Date.now() - (data.positionAgeMs ?? 0) });
  }

  updateAircrafts(reports);

  const { interpolator } = useCat021.getState();

  for (const report of reports) {
    // The path must run through the aircraft as drawn. At the reported position it bends aside to reach it.
    // Not on the runway: an aircraft that brakes is drawn up to 200 m too far, and the path would turn back.
    // Not from radar either: there the drawn position weaves 200 m around the course, the reported one 30 m.
    const drawn = report.asterixType === 'Cat021' ? interpolator?.getPosition(report.icaoAddress) : undefined;

    updatePath({ ...report, ...drawn }, interpolator?.getDelay(report.icaoAddress) ?? 0);
  }
}

/** Opens the live traffic stream; does nothing while it is open. */
export function connectTraffic() {
  if (ws) return;

  times = { startedAt: Date.now() };

  const protocol = import.meta.env.VITE_API_URL.startsWith('https') ? 'wss' : 'ws';
  ws = new WebSocketClient<BBox, Cat021Message | Cat021Message[]>(`${protocol}://${import.meta.env.VITE_APP_DOMAIN}/ws/cat021-track`, {
    onOpen: () => {
      console.log('[Cat021 Service] Connected successfully');
      useCat021.getState().startInterpolation();
      loadPath();
    },
    onMessage: onMessageReceived,
    onError: (e) => console.error('[Cat021] WebSocket error', e.timeStamp),
    onClose: (e) => {
      console.log('[Cat021] Disconnected', e.code, e.reason);
      useCat021.getState().stopInterpolation();
    },
    reconnect: true,
    reconnectInterval: 5000,
    maxRetries: Infinity,
  });
}

/** Closes the stream and stops the interpolator, for playback. */
export function disconnectTraffic() {
  ws?.close();

  const { interpolator } = useCat021.getState();
  if (interpolator) {
    interpolator.stop();
    interpolator.clear();
  }

  ws = null;
  times = null;
}
