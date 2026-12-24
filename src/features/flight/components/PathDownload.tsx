import { Download } from 'lucide-react';
import { t } from '@/shared/lib/i18n';
import { Button } from '@/shared/ui/button';
import useClickedPlane from '../store/selection';
import { pathFileName, pathToCsv, pathToKml } from '../model/pathExport';

function save(fileName: string, type: string, content: string) {
  const link = document.createElement('a');

  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = fileName;
  link.click();
  // Not at once: some browsers start the download later
  setTimeout(URL.revokeObjectURL, 10_000, link.href);
}

/** Saves the path on the map as a file. Nothing until there is a path. */
export default function PathDownload({ name }: { name: string }) {
  const path = useClickedPlane((state) => state.path);

  if (path.length < 2) return null;

  const fileName = pathFileName(name, path);

  return (
    <div className="mb-4 grid grid-cols-2 gap-2">
      <Button variant="outline" size="sm" className="cursor-pointer" aria-label={t('Download path as KML, for Google Earth')} title={t('For Google Earth')} onClick={() => save(`${fileName}.kml`, 'application/vnd.google-earth.kml+xml', pathToKml(name, path))}>
        <Download /> {t('Path as KML')}
      </Button>
      <Button variant="outline" size="sm" className="cursor-pointer" aria-label={t('Download path as CSV, for a spreadsheet')} title={t('For a spreadsheet')} onClick={() => save(`${fileName}.csv`, 'text/csv', pathToCsv(path))}>
        <Download /> {t('Path as CSV')}
      </Button>
    </div>
  );
}
