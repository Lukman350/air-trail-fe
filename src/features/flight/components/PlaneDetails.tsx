import { Table, TableCaption, TableRow, TableBody, TableCell } from '@/shared/ui/table';
import type { Cat021 } from '@/features/traffic/model/cat021';

const flightLevelToFeet = (flightLevel: number | undefined): number => {
  if (flightLevel == null || isNaN(flightLevel)) return 0;
  return flightLevel * 100;
};

/** The latest report of the plane as a table. emergency is the meaning of an emergency squawk. */
export default function PlaneDetails({ plane, emergency }: { plane?: Cat021; emergency?: string }) {
  return (
    <Table>
      <TableCaption>Last Received: {plane?.updateTimestamp ? new Date(plane?.updateTimestamp).toUTCString() : ''}</TableCaption>
      <TableBody className="border-t border-b">
        <TableRow>
          <TableCell className="font-medium">{plane?.vehicle ? 'Type' : 'Aircraft Type'}</TableCell>
          <TableCell>{plane?.vehicle ? 'Airport vehicle' : plane?.aircraftType || 'N/A'}</TableCell>
        </TableRow>
        {!plane?.vehicle && (
          <TableRow>
            <TableCell className="font-medium">Aircraft Registration</TableCell>
            <TableCell>{plane?.registration || 'N/A'}</TableCell>
          </TableRow>
        )}
        {!plane?.vehicle && (
          <TableRow>
            <TableCell className="font-medium">Squawk</TableCell>
            <TableCell className={emergency ? 'font-semibold text-orange-600' : undefined}>
              {plane?.mode3A || 'N/A'}
              {emergency && ` (${emergency})`}
            </TableCell>
          </TableRow>
        )}
        <TableRow>
          <TableCell className="font-medium">Ground Speed</TableCell>
          <TableCell>{Math.floor(plane?.speed || 0)} kts</TableCell>
        </TableRow>
        <TableRow>
          <TableCell className="font-medium">Heading</TableCell>
          <TableCell>{Math.floor(plane?.heading || 0)}°</TableCell>
        </TableRow>
        {!plane?.vehicle && (
          <TableRow>
            <TableCell className="font-medium">Altitude</TableCell>
            <TableCell>{flightLevelToFeet(plane?.flightLevel).toFixed(0)} ft</TableCell>
          </TableRow>
        )}
        <TableRow>
          <TableCell className="font-medium">Latitude</TableCell>
          <TableCell>{plane?.coordinates[1].toFixed(4)}</TableCell>
        </TableRow>
        <TableRow>
          <TableCell className="font-medium">Longitude</TableCell>
          <TableCell>{plane?.coordinates[0].toFixed(4)}</TableCell>
        </TableRow>
        <TableRow>
          <TableCell className="font-medium">Data Source</TableCell>
          <TableCell>{plane?.asterixType}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}
