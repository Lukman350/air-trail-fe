import useClickedPlane from '@/hooks/useClickedPlane';
import type { Cat021 } from '@/services/useCat021';
import { flightLevelToMeters, toRad } from '@/utils/geo';
import { getIcons } from '@/utils/icons';
import { Cartesian2, Cartesian3, Color, DistanceDisplayCondition, NearFarScalar } from '@cesium/core';
import { BillboardCollection, HorizontalOrigin, LabelCollection, LabelStyle, VerticalOrigin, type Billboard, type Label } from '@cesium/engine';
import { requestRender } from '../useMap';
import pathLayer from './pathLayer';

const ICON_SIZE = 30;
const YELLOW = Color.fromCssColorString('#fcd34d');
const RED = Color.fromCssColorString('#f87171');

// From this distance in metres, icons shrink and callsigns are hidden
const FAR = 1_500_000;
const SCALE_BY_DISTANCE = new NearFarScalar(FAR, 1, 8_000_000, 0.6);
const LABEL_DISTANCE = new DistanceDisplayCondition(0, FAR);

const billboards = new BillboardCollection();
const labels = new LabelCollection();
const aircraft = new Map<string, { billboard: Billboard; label: Label }>();

let selected: string | undefined;
let hovered: string | undefined;

/** The SVGs come in many sizes. Drawn on one small canvas size they stay sharp, and keep their shape. */
async function loadIcon(url: string) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ICON_SIZE * 1.5;

  const scale = canvas.width / Math.max(image.width, image.height);
  const [width, height] = [image.width * scale, image.height * scale];
  canvas.getContext('2d')!.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);

  return canvas;
}

function updateStyle(icaoAddress?: string) {
  const shapes = icaoAddress && aircraft.get(icaoAddress);

  if (!shapes) return;

  shapes.billboard.color = shapes.label.fillColor = icaoAddress === selected ? RED : YELLOW;
  shapes.billboard.scale = icaoAddress === hovered ? 1.25 : 1;
  requestRender();
}

const aircraftLayer = {
  primitives: [billboards, labels],

  get visible() {
    return billboards.show;
  },
  set visible(visible: boolean) {
    billboards.show = labels.show = visible;
    requestRender();
  },

  /** Adds an aircraft or moves it. */
  put(data: Cat021) {
    const { icaoAddress } = data;
    const altitude = flightLevelToMeters(data.flightLevel ?? 0);
    const position = Cartesian3.fromDegrees(data.longitude, data.latitude, altitude);
    let shapes = aircraft.get(icaoAddress);

    if (!shapes) {
      shapes = {
        // The id is what a click on the map returns
        billboard: billboards.add({
          id: icaoAddress,
          position,
          width: ICON_SIZE,
          height: ICON_SIZE,
          // Rotation is measured from north
          alignedAxis: Cartesian3.UNIT_Z,
          scaleByDistance: SCALE_BY_DISTANCE,
        }),
        label: labels.add({
          id: icaoAddress,
          position,
          font: 'bold 14px Ubuntu, sans-serif',
          style: LabelStyle.FILL_AND_OUTLINE,
          outlineColor: Color.BLACK,
          outlineWidth: 3,
          pixelOffset: new Cartesian2(0, -20),
          horizontalOrigin: HorizontalOrigin.CENTER,
          verticalOrigin: VerticalOrigin.BOTTOM,
          distanceDisplayCondition: LABEL_DISTANCE,
        }),
      };
      aircraft.set(icaoAddress, shapes);
      updateStyle(icaoAddress);
    }

    const { billboard, label } = shapes;
    const { icon } = getIcons(data.aircraftType || 'A320');

    if (billboard.image !== icon) billboard.setImage(icon, () => loadIcon(`${import.meta.env.VITE_API_URL}/aircraft/${icon}.svg`));

    billboard.position = label.position = position;
    billboard.rotation = -toRad(data.heading ?? 0);
    label.text = data.callsign?.trim() || 'N/A';

    if (icaoAddress === selected) pathLayer.moveTail(position, altitude);

    requestRender();
  },

  remove(icaoAddress: string) {
    const shapes = aircraft.get(icaoAddress);

    if (!shapes) return;

    billboards.remove(shapes.billboard);
    labels.remove(shapes.label);
    aircraft.delete(icaoAddress);

    if (icaoAddress === selected) pathLayer.moveTail();

    requestRender();
  },

  getPosition: (icaoAddress: string) => aircraft.get(icaoAddress)?.billboard.position,

  setHovered(icaoAddress?: string) {
    if (icaoAddress === hovered) return;

    const previous = hovered;
    hovered = icaoAddress;
    updateStyle(previous);
    updateStyle(hovered);
  },
};

useClickedPlane.subscribe(({ plane }) => {
  if (plane?.icaoAddress === selected) return;

  const previous = selected;
  selected = plane?.icaoAddress;
  updateStyle(previous);
  updateStyle(selected);
});

export default aircraftLayer;
