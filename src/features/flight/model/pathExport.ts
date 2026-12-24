import { flightLevelToMeters } from '@/shared/lib/geo';
import type { PathPoint } from './path';

const escapeXml = (text: string) => text.replace(/[<>&]/g, (character) => `&#${character.charCodeAt(0)};`);

/** One row per path point, for a spreadsheet. */
export const pathToCsv = (points: PathPoint[]) =>
  ['time_utc,latitude,longitude,altitude_ft', ...points.map(([longitude, latitude, flightLevel, time]) => [new Date(time).toISOString(), latitude, longitude, Math.round(flightLevel * 100)].join())].join('\n') + '\n';

/** The path as a line at its altitude, with a curtain down to the ground, for Google Earth. */
export const pathToKml = (name: string, points: PathPoint[]) => `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(name)}</name>
    <Placemark>
      <name>${escapeXml(name)}</name>
      <Style>
        <LineStyle><color>ff0c59e8</color><width>3</width></LineStyle>
        <PolyStyle><color>400c59e8</color></PolyStyle>
      </Style>
      <LineString>
        <extrude>1</extrude>
        <altitudeMode>absolute</altitudeMode>
        <coordinates>${points.map(([longitude, latitude, flightLevel]) => `${longitude},${latitude},${Math.round(flightLevelToMeters(flightLevel))}`).join(' ')}</coordinates>
      </LineString>
    </Placemark>
  </Document>
</kml>
`;

/** Like GIA564_2026-12-24, with the UTC day the path begins and nothing that a file name cannot have. */
export const pathFileName = (name: string, points: PathPoint[]) => `${name.trim().replace(/[^\w-]+/g, '_')}_${new Date(points[0][3]).toISOString().slice(0, 10)}`;
