import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { t } from '@/shared/lib/i18n';
import useAlerts from '../store';
import { getPermission } from '../notify';
import HappeningNow from './HappeningNow';

/** What is happening now, and the watched aircraft: add one by name, or remove it. */
export default function AlertsPanel() {
  const { watched, watch, unwatch } = useAlerts();
  const [name, setName] = useState('');
  const [permission, setPermission] = useState(getPermission);

  return (
    <div className="grid gap-3">
      <HappeningNow />
      <form
        className="grid gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          setName('');
          watch(name).finally(() => setPermission(getPermission()));
        }}
      >
        <Label htmlFor="alert-name">{t('Alert me about a callsign or registration')}</Label>
        <div className="flex gap-2">
          <input id="alert-name" className="h-9 w-full rounded border bg-background px-2 text-sm" placeholder={t('GIA408 or PK-GPG')} value={name} onChange={(event) => setName(event.target.value)} />
          <Button type="submit" size="sm" variant="outline" disabled={!name.trim()}>
            {t('Add')}
          </Button>
        </div>
      </form>

      {!!watched.length && (
        <ul className="max-h-48 overflow-y-auto rounded border text-sm [scrollbar-width:thin]">
          {watched.map((watchedName) => (
            <li key={watchedName} className="flex items-center justify-between pl-2">
              <span className="font-mono">{watchedName}</span>
              <button type="button" aria-label={t('Remove {name}', { name: watchedName })} className="cursor-pointer p-2 text-muted-foreground hover:text-foreground" onClick={() => unwatch(watchedName)}>
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        {t(
          'You get an alert when one appears on the map, comes down below 10,000 ft, holds, goes around, gets close to another aircraft, or squawks an emergency, while Air Trail is open in a tab.'
        )}
        {(permission === 'denied' || permission === 'unsupported') && ` ${t('This browser does not allow notifications here, so alerts only show on the map.')}`}
      </p>
    </div>
  );
}
