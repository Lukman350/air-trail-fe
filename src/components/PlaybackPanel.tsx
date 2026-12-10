import usePlayback from '@/services/usePlayback';
import type { FlightSummary } from '@/utils/playback';
import { Pause, Play, Search } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';

const SPEEDS = [1, 10, 60];
const fieldClass = 'h-9 w-full rounded border bg-background px-2 text-sm';

/** The value a datetime-local input takes, in local time, to the second. */
const toInput = (time: number) => new Date(time - new Date(time).getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
/** A cleared or half-typed input gives no time. */
const fromInput = (value: string) => new Date(value).getTime();
const formatFlight = ({ from, to }: FlightSummary) =>
  `${new Date(from).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} – ${new Date(to).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
/** The time at an end of the slider, with the date when the range spans days. */
const formatEnd = (time: number, withDate: boolean) =>
  new Date(time).toLocaleString([], { ...(withDate && { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' });

export default function PlaybackPanel() {
  const { active, playing, time, begin, end, speed, from, to, only, query, flights, searching, start, stop, setPlaying, setSpeed, setRange, setQuery, search, choose, seek } = usePlayback();
  const now = toInput(Date.now());

  return (
    <div className="grid gap-3">
      <form
        className="grid gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <Label htmlFor="playback-flight">Flight number</Label>
        <div className="flex gap-2">
          <input id="playback-flight" className={fieldClass} placeholder="GIA408, or empty for all aircraft" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Button type="submit" size="sm" variant="outline" aria-label="Search flights" disabled={searching}>
            <Search className="size-4" />
          </Button>
        </div>
        {flights === null && <p className="text-sm text-red-600">Search failed</p>}
        {flights?.length === 0 && <p className="text-sm text-muted-foreground">No flights in the last 7 days. Use the ICAO callsign, such as GIA408.</p>}
        {!!flights?.length && (
          <ul className="max-h-36 overflow-y-auto rounded border text-sm [scrollbar-width:thin]">
            {flights.map((flight) => {
              const chosen = only?.icao === flight.icaoAddress && from === flight.from;
              return (
                <li key={flight.icaoAddress + flight.from}>
                  <button type="button" aria-pressed={chosen} className={`w-full px-2 py-1 text-left hover:bg-muted ${chosen ? 'bg-muted font-semibold' : ''}`} onClick={() => choose(flight)}>
                    {formatFlight(flight)} <span className="text-muted-foreground">{[flight.registration, flight.aircraftType].filter(Boolean).join(' · ')}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </form>

      <div className="grid grid-cols-2 gap-2">
        <div className="grid gap-1">
          <Label htmlFor="playback-from">From</Label>
          <input
            id="playback-from"
            type="datetime-local"
            step="1"
            className={fieldClass}
            value={toInput(from)}
            max={now}
            onChange={(e) => fromInput(e.target.value) && setRange(fromInput(e.target.value), to)}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="playback-to">To</Label>
          <input
            id="playback-to"
            type="datetime-local"
            step="1"
            className={fieldClass}
            value={toInput(to)}
            max={now}
            onChange={(e) => fromInput(e.target.value) && setRange(from, fromInput(e.target.value))}
          />
        </div>
      </div>

      <Button size="sm" disabled={!(from < to && from < Date.now())} onClick={() => start(from, to, only?.icao)}>
        Play
      </Button>

      {active && (
        <>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" aria-label={playing ? 'Pause' : 'Play'} disabled={time >= end} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </Button>
            {SPEEDS.map((value) => (
              <Button key={value} size="sm" variant={value === speed ? 'default' : 'outline'} aria-pressed={value === speed} onClick={() => setSpeed(value)}>
                {value}×
              </Button>
            ))}
            <span className="ml-auto text-sm tabular-nums">{new Date(time).toLocaleString()}</span>
          </div>
          <input
            type="range"
            aria-label="Playback time"
            className="w-full cursor-pointer accent-primary"
            min={begin}
            max={end}
            step={1000}
            value={time}
            onChange={(e) => seek(Number(e.target.value))}
          />
          <div className="-mt-2 flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{formatEnd(begin, new Date(begin).toDateString() !== new Date(end).toDateString())}</span>
            <span>{formatEnd(end, new Date(begin).toDateString() !== new Date(end).toDateString())}</span>
          </div>
          <Button size="sm" variant="destructive" onClick={stop}>
            Back to live
          </Button>
        </>
      )}
    </div>
  );
}
