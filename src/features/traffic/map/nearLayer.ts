import aircraftLayer from './aircraftLayer';
import type { Pair } from '../model/proximity';
import { Cartesian3, Color } from '@cesium/core';
import { HorizontalOrigin, LabelCollection, LabelStyle, Material, PolylineCollection, VerticalOrigin, type Label, type Polyline } from '@cesium/engine';
import { requestRender } from '@/shared/map/useMap';
import { formatNumber } from '@/shared/lib/i18n';

const SIGNAL = Color.fromCssColorString('#e8590c');

const lines = new PolylineCollection();
const labels = new LabelCollection();
let drawn: { pair: Pair; line: Polyline; label: Label }[] = [];

/** A line between aircraft that are close together, with their distance now. */
const nearLayer = {
  primitives: [lines, labels],

  set(pairs: Pair[]) {
    if (!pairs.length && !drawn.length) return;

    lines.removeAll();
    labels.removeAll();
    drawn = pairs.map((pair) => ({
      pair,
      line: lines.add({ width: 2, material: Material.fromType('Color', { color: SIGNAL }) }),
      label: labels.add({
        // arrange puts it in place
        position: Cartesian3.ZERO,
        text: `${formatNumber(pair.near.distance, 1)} NM · ${Math.round(pair.near.height / 100) * 100} ft`,
        font: '600 12px "IBM Plex Sans", sans-serif',
        fillColor: Color.fromCssColorString('#1d3557'),
        outlineColor: Color.WHITE,
        outlineWidth: 3,
        style: LabelStyle.FILL_AND_OUTLINE,
        horizontalOrigin: HorizontalOrigin.CENTER,
        verticalOrigin: VerticalOrigin.CENTER,
      }),
    }));
    requestRender();
  },

  /** Ties the lines to where the aircraft are drawn. Runs before each render. */
  arrange() {
    for (const { pair, line, label } of drawn) {
      const from = aircraftLayer.getPosition(pair.plane.icaoAddress);
      const to = aircraftLayer.getPosition(pair.other.icaoAddress);

      line.show = label.show = aircraftLayer.visible && !!from && !!to;
      if (!from || !to) continue;

      line.positions = [from, to];
      label.position = Cartesian3.midpoint(from, to, new Cartesian3());
    }
  },
};

export default nearLayer;
