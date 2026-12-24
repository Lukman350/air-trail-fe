import type { Cat021 } from '@/features/traffic/model/cat021';
import { getLostTime } from '@/features/traffic/model/estimate';

const flightLevelToFeet = (flightLevel: number | undefined): number => {
  if (flightLevel == null || isNaN(flightLevel)) return 0;
  return flightLevel * 100;
};

function Row({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`font-mono text-[13px] ${className ?? ''}`}>{children}</dd>
    </div>
  );
}

/** The latest report of the plane. emergency is the meaning of an emergency squawk. */
export default function PlaneDetails({ plane, emergency }: { plane?: Cat021; emergency?: string }) {
  const lostTime = plane && getLostTime(plane);
  // The backend repeats the last report with a new timestamp
  const receivedAt = lostTime ? plane.positionTimeMs : plane?.updateTimestamp;

  return (
    <div className="grid gap-3">
      {lostTime && (
        <p role="status" className="rounded-md border border-line bg-muted px-3 py-2 text-sm">
          No sensor has seen this aircraft for {Math.floor(lostTime / 60_000)} minutes. The map shows an estimated position; the values below are the last known ones.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {plane?.vehicle && <Row label="Type">Airport vehicle</Row>}
        {!plane?.vehicle && <Row label="Altitude">{flightLevelToFeet(plane?.flightLevel).toFixed(0)} ft</Row>}
        <Row label="Ground speed">{Math.floor(plane?.speed || 0)} kt</Row>
        <Row label="Heading">{Math.floor(plane?.heading || 0)}°</Row>
        {!plane?.vehicle && (
          <Row label="Squawk" className={emergency ? 'font-semibold text-emergency' : undefined}>
            {plane?.mode3A || 'N/A'}
            {emergency && ` (${emergency})`}
          </Row>
        )}
        <Row label="Latitude">{plane?.coordinates[1].toFixed(4)}</Row>
        <Row label="Longitude">{plane?.coordinates[0].toFixed(4)}</Row>
        <Row label="Data source">{plane?.asterixType}</Row>
      </dl>
      <p className="text-xs text-muted-foreground">Last received {receivedAt ? new Date(receivedAt).toUTCString() : ''}</p>
    </div>
  );
}
