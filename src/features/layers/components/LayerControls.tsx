import { CloudLightning, PlaneIcon, TowerControl, Truck, type LucideIcon } from 'lucide-react';
import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
import { useState } from 'react';
import { aircraftLayer, vehicleLayer } from '@/features/traffic';
import { airportLayer } from '@/features/airport';
import { sigmetLayer, useSigmets } from '@/features/weather';
import useMap from '@/shared/map/useMap';
import { BASE_MAPS, type BaseMapId } from '@/shared/map/baseMaps';
import { t } from '@/shared/lib/i18n';

function LayerToggle({ id, label, icon: Icon, layer, note }: { id: string; label: string; icon: LucideIcon; layer: { visible: boolean }; note?: string }) {
  const [visible, setVisible] = useState(layer.visible);

  const toggle = () => {
    layer.visible = !visible;
    setVisible(!visible);
  };

  return (
    <div className="flex items-center gap-3">
      <Checkbox id={id} onCheckedChange={toggle} checked={visible} />
      <Icon className="size-4 text-muted-foreground" aria-hidden />
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
      {note && (
        <span className="ml-auto text-xs text-muted-foreground" role="status">
          {note}
        </span>
      )}
    </div>
  );
}

export default function LayerControls() {
  const { baseMap, setBaseMap } = useMap();
  const { sigmets, failed } = useSigmets();

  return (
    <div className="grid gap-4">
      <div className="grid gap-3">
        <LayerToggle id="layer-plane" label={t('Aircraft')} icon={PlaneIcon} layer={aircraftLayer} />
        <LayerToggle id="layer-airport" label={t('Airports')} icon={TowerControl} layer={airportLayer} />
        <LayerToggle id="layer-vehicle" label={t('Airport vehicles')} icon={Truck} layer={vehicleLayer} />
        <LayerToggle
          id="layer-sigmet"
          label={t('Weather warnings')}
          icon={CloudLightning}
          layer={sigmetLayer}
          note={failed ? t('Not available') : sigmets && (sigmets.length ? t('{count} now', { count: sigmets.length }) : t('None now'))}
        />
      </div>

      <fieldset className="grid gap-2 border-t border-line pt-3">
        <legend className="mb-1 text-xs text-muted-foreground">{t('Base map')}</legend>
        {(Object.keys(BASE_MAPS) as BaseMapId[]).map((id) => (
          <label key={id} className="flex items-center gap-3 text-sm">
            <input type="radio" name="base-map" value={id} checked={baseMap === id} onChange={() => setBaseMap(id)} className="size-4 accent-signal" />
            {BASE_MAPS[id].name}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
