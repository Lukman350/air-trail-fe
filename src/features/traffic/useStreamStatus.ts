import { useEffect, useState } from 'react';
import { getStreamTimes } from './socket';
import useCat021 from './store';
import { getStreamStatus, type StreamStatus } from './model/streamStatus';

/** The state of the live stream, checked every second because silence sends no event. "connecting" while there is none, as in playback. */
export default function useStreamStatus() {
  const [status, setStatus] = useState<StreamStatus>('connecting');

  useEffect(() => {
    const check = () => {
      const times = getStreamTimes();
      const planes = Object.values(useCat021.getState().aircrafts).map(({ current }) => current);

      setStatus(times ? getStreamStatus(times, planes) : 'connecting');
    };
    const timer = setInterval(check, 1000);

    return () => clearInterval(timer);
  }, []);

  return status;
}
