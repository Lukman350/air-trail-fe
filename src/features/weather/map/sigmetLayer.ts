import { fetchSigmets } from '../api';
import { describeSigmet, type Sigmet } from '../model/sigmet';
import useSigmets from '../store';
import { BoundingSphere, Cartesian3, Color, ColorGeometryInstanceAttribute, Geometry, GeometryInstance, PolygonGeometry, PolylineGeometry } from '@cesium/core';
import { HorizontalOrigin, LabelCollection, LabelStyle, PerInstanceColorAppearance, PolylineColorAppearance, Primitive, PrimitiveCollection, SceneTransforms, VerticalOrigin, type Scene } from '@cesium/engine';
import { requestRender } from '@/shared/map/useMap';
import { withoutOverlap } from '@/shared/lib/labels';

// Above the globe, which would cover the flat pieces an area is drawn with, and below the route line
const HEIGHT = 500;
const REFRESH = 5 * 60_000;
// Pixels that the longest usual label takes
const LABEL_SIZE = { width: 90, height: 28 };

// Told apart by colour-blind people too; the label has the name
const STORM = Color.fromCssColorString('#d6336c');
const ASH = Color.fromCssColorString('#b07d00');
const OTHER = Color.fromCssColorString('#3b5bdb');
const COLORS: Record<string, Color> = { TS: STORM, TSGR: STORM, TC: STORM, VA: ASH };

const areas = new PrimitiveCollection();
const labels = new LabelCollection();

function draw(sigmets: Sigmet[]) {
  areas.removeAll();
  labels.removeAll();

  const fills: GeometryInstance[] = [];
  const outlines: GeometryInstance[] = [];

  for (const sigmet of sigmets) {
    const color = COLORS[sigmet.hazard] ?? OTHER;
    const { title, heights } = describeSigmet(sigmet);
    // An outline without a surface gives no geometry
    const add = (to: GeometryInstance[], geometry: Geometry | undefined, alpha: number) => {
      if (geometry) to.push(new GeometryInstance({ id: sigmet, geometry, attributes: { color: ColorGeometryInstanceAttribute.fromColor(color.withAlpha(alpha)) } }));
    };

    for (const area of sigmet.areas) {
      const positions = area.map(([longitude, latitude]) => Cartesian3.fromDegrees(longitude, latitude, HEIGHT));

      add(fills, PolygonGeometry.createGeometry(PolygonGeometry.fromPositions({ positions, height: HEIGHT, vertexFormat: PerInstanceColorAppearance.FLAT_VERTEX_FORMAT })), 0.15);
      add(outlines, PolylineGeometry.createGeometry(new PolylineGeometry({ positions: [...positions, positions[0]], width: 1.5, vertexFormat: PolylineColorAppearance.VERTEX_FORMAT })), 0.9);
      labels.add({
        id: sigmet,
        position: BoundingSphere.fromPoints(positions).center,
        text: `${title}\n${heights}`,
        font: '600 11px "IBM Plex Sans", sans-serif',
        fillColor: Color.fromCssColorString('#1d3557'),
        outlineColor: Color.WHITE,
        outlineWidth: 3,
        style: LabelStyle.FILL_AND_OUTLINE,
        horizontalOrigin: HorizontalOrigin.CENTER,
        verticalOrigin: VerticalOrigin.CENTER,
      });
    }
  }

  if (fills.length) areas.add(new Primitive({ geometryInstances: fills, appearance: new PerInstanceColorAppearance({ flat: true, translucent: true }), asynchronous: false }));
  if (outlines.length) areas.add(new Primitive({ geometryInstances: outlines, appearance: new PolylineColorAppearance(), asynchronous: false }));
  requestRender();
}

let on = false;
let live = true;
let timer: ReturnType<typeof setInterval> | undefined;

function show(sigmets: Sigmet[] | undefined, failed: boolean) {
  useSigmets.setState({ sigmets, failed });
  draw(sigmets ?? []);
}

async function refresh() {
  const loaded = await fetchSigmets().catch(() => null);
  // Switched off meanwhile
  if (!timer) return;

  // A warning stays until it ends, also when newer ones cannot be loaded
  show(loaded ?? useSigmets.getState().sigmets?.filter(({ validTo }) => validTo > Date.now()), !loaded);
}

function update() {
  clearInterval(timer);
  timer = undefined;

  if (on && live) {
    timer = setInterval(refresh, REFRESH);
    refresh();
  } else {
    show(undefined, false);
  }
}

/** Areas with a weather warning, loaded while the layer is on. A click on one gives its Sigmet. */
const sigmetLayer = {
  primitives: [areas, labels],

  get visible() {
    return on;
  },
  set visible(visible: boolean) {
    on = visible;
    update();
  },

  /** Hides names that would cover another one. Runs before each render. */
  arrange(scene: Scene) {
    const all = Array.from({ length: labels.length }, (_, i) => labels.get(i));
    const boxes = all.flatMap((label) => {
      const point = SceneTransforms.worldToWindowCoordinates(scene, label.position);
      return point ? { label, x: point.x, y: point.y, ...LABEL_SIZE } : [];
    });
    const shown = new Set(withoutOverlap(boxes).map(({ label }) => label));

    for (const label of all) label.show = shown.has(label);
  },

  /** The warnings are today's, so playback hides them. */
  setLive(value: boolean) {
    if (live === value) return;
    live = value;
    update();
  },
};

export default sigmetLayer;
