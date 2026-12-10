import type { Cat021 } from '@/features/traffic/model/cat021';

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
  return (
    <div className="grid gap-3">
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
      <p className="text-xs text-muted-foreground">Last received {plane?.updateTimestamp ? new Date(plane.updateTimestamp).toUTCString() : ''}</p>
    </div>
  );
}
