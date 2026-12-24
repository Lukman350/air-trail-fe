import { useState } from 'react';
import { Check, Link, Pause, Play, SlidersHorizontal } from 'lucide-react';
import { useDock } from '@/shared/lib/dock';
import { withPlayback } from '../model/playbackLink';
import usePlayback from '../store';

const SPEEDS = [1, 10, 60];

/** The time at an end of the slider, with the date when the range spans days. */
const formatEnd = (time: number, withDate: boolean) =>
  new Date(time).toLocaleString([], {
    ...(withDate && { day: 'numeric', month: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
  });

/** Takes the place of the dock while playing back: play, the time, speed, and the way back to live. */
export default function PlaybackBar() {
  const { playing, time, begin, end, speed, only, setPlaying, setSpeed, seek, stop } = usePlayback();
  const [copied, setCopied] = useState(false);
  const spansDays = new Date(begin).toDateString() !== new Date(end).toDateString();
  const speedClass = (value: number) =>
    `h-8 cursor-pointer rounded-full px-2.5 font-mono text-xs ${value === speed ? 'bg-ink text-white' : 'text-muted-foreground hover:bg-sea hover:text-foreground'}`;

  const copyLink = async () => {
    const { time, begin, end, icao } = usePlayback.getState();
    const url = withPlayback(new URL(window.location.href), { from: begin, to: end, at: time, icao });
    // The one aircraft of the playback opens too, also when nothing is selected here
    if (icao && !url.searchParams.has('flight')) url.searchParams.set('flight', only?.icao === icao ? only.callsign : icao);

    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
      setTimeout(setCopied, 2000, false);
    } catch {
      // No clipboard on http, or not allowed
      window.prompt('Copy this link', url.href);
    }
  };

  return (
    <div className="grid w-[min(640px,calc(100vw-2rem))] gap-1 rounded-2xl border border-line bg-white px-3 py-2 shadow-lg">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-label={playing ? 'Pause' : 'Play'}
          disabled={time >= end}
          className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-signal text-white disabled:opacity-50"
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <div className="grid leading-tight">
          <span className="font-mono text-sm tabular-nums">
            {new Date(time).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </span>
          <span className="text-xs text-muted-foreground">
            {new Date(time).toLocaleDateString([], {
              day: 'numeric',
              month: 'short',
            })}
            {only && <span className="font-mono"> · {only.callsign?.trim() || only.icao}</span>}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-0.5" role="group" aria-label="Playback speed">
          {SPEEDS.map((value) => (
            <button key={value} type="button" aria-pressed={value === speed} className={speedClass(value)} onClick={() => setSpeed(value)}>
              {value}×
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={copied ? 'Link copied' : 'Copy link to this moment'}
          title={copied ? 'Link copied' : 'Copy link to this moment'}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-sea hover:text-foreground"
          onClick={copyLink}
        >
          {copied ? <Check className="size-4" /> : <Link className="size-4" />}
        </button>
        <button
          type="button"
          aria-label="Change playback"
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-sea hover:text-foreground"
          onClick={() => useDock.getState().toggle('playback')}
        >
          <SlidersHorizontal className="size-4" />
        </button>
        <button type="button" className="h-8 cursor-pointer rounded-full border border-line px-3 text-sm font-medium hover:bg-sea" onClick={stop}>
          Back to live
        </button>
      </div>
      <input type="range" aria-label="Playback time" className="w-full cursor-pointer accent-signal" min={begin} max={end} step={1000} value={time} onChange={(e) => seek(Number(e.target.value))} />
      <div className="-mt-1 flex justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
        <span>{formatEnd(begin, spansDays)}</span>
        <span>{formatEnd(end, spansDays)}</span>
      </div>
    </div>
  );
}
