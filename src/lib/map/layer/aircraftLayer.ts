import useClickedPlane from '@/hooks/useClickedPlane';
import useFilter from '@/hooks/useFilter';
import type { Cat021 } from '@/services/useCat021';
import { flightLevelToMeters, toRad } from '@/utils/geo';
import { getIcons } from '@/utils/icons';
import { matchesFilter } from '@/utils/planeFilter';
import { Cartesian2, Cartesian3, Color, DistanceDisplayCondition, NearFarScalar } from '@cesium/core';
import { BillboardCollection, HorizontalOrigin, LabelCollection, LabelStyle, VerticalOrigin, type Billboard, type Label } from '@cesium/engine';
import useMap, { requestRender } from '../useMap';
import { follow } from '../view';
import pathLayer from './pathLayer';

const ICON_SIZE = 30;
const VEHICLE_SIZE = 20;
const YELLOW = Color.fromCssColorString('#fcd34d');
const CYAN = Color.fromCssColorString('#67e8f9');
const RED = Color.fromCssColorString('#f87171');

// From this distance in metres, icons shrink and callsigns are hidden
const FAR = 1_500_000;
const SCALE_BY_DISTANCE = new NearFarScalar(FAR, 1, 8_000_000, 0.6);
const LABEL_DISTANCE = new DistanceDisplayCondition(0, FAR);

// From this distance, everything at the airport would be one pile of icons
const GROUND_DISTANCE = new DistanceDisplayCondition(0, 60_000);

const createGroup = () => {
  const billboards = new BillboardCollection();
  const labels = new LabelCollection();

  return {
    billboards,
    labels,
    get visible() {
      return billboards.show;
    },
    set visible(visible: boolean) {
      billboards.show = labels.show = visible;
      requestRender();
    },
  };
};

const planes = createGroup();
/** Airport vehicles. They are tracked like aircraft, but can be hidden separately. */
export const vehicleLayer = createGroup();

const aircraft = new Map<string, { billboard: Billboard; label: Label; group: typeof planes }>();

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

  shapes.billboard.color = shapes.label.fillColor = icaoAddress === selected ? RED : shapes.group === vehicleLayer ? CYAN : YELLOW;
  if (icaoAddress !== selected) shapes.billboard.eyeOffset = shapes.label.eyeOffset = Cartesian3.ZERO;
  shapes.billboard.scale = icaoAddress === hovered ? 1.25 : 1;
  requestRender();
}

const aircraftLayer = {
  primitives: [planes.billboards, planes.labels, vehicleLayer.billboards, vehicleLayer.labels],

  get visible() {
    return planes.visible;
  },
  set visible(visible: boolean) {
    planes.visible = visible;
  },

  /** Adds an aircraft or moves it. */
  put(data: Cat021) {
    const { icaoAddress } = data;
    const altitude = flightLevelToMeters(data.flightLevel ?? 0);
    const position = Cartesian3.fromDegrees(data.longitude, data.latitude, altitude);
    let shapes = aircraft.get(icaoAddress);

    if (!shapes) {
      const group = data.vehicle ? vehicleLayer : planes;
      const size = data.vehicle ? VEHICLE_SIZE : ICON_SIZE;

      shapes = {
        group,
        // The id is what a click on the map returns
        billboard: group.billboards.add({
          id: icaoAddress,
          position,
          width: size,
          height: size,
          // Rotation is measured from north
          alignedAxis: Cartesian3.UNIT_Z,
          scaleByDistance: SCALE_BY_DISTANCE,
        }),
        label: group.labels.add({
          id: icaoAddress,
          position,
          font: 'bold 14px Ubuntu, sans-serif',
          style: LabelStyle.FILL_AND_OUTLINE,
          outlineColor: Color.BLACK,
          outlineWidth: 3,
          pixelOffset: new Cartesian2(0, -20),
          horizontalOrigin: HorizontalOrigin.CENTER,
          verticalOrigin: VerticalOrigin.BOTTOM,
        }),
      };
      aircraft.set(icaoAddress, shapes);
      updateStyle(icaoAddress);
    }

    const { billboard, label } = shapes;
    const icon = data.vehicle ? 'vehicle' : getIcons(data.aircraftType || 'A320').icon;

    if (billboard.image !== icon) billboard.setImage(icon, () => loadIcon(`${import.meta.env.VITE_API_URL}/aircraft/${icon}.svg`));

    billboard.position = label.position = position;
    billboard.rotation = -toRad(data.heading ?? 0);
    label.text = data.callsign?.trim() || 'N/A';

    const nearOnly = data.onGround && icaoAddress !== selected;
    // Cesium's types do not allow undefined, which means no limit
    billboard.distanceDisplayCondition = (nearOnly ? GROUND_DISTANCE : undefined)!;
    label.distanceDisplayCondition = nearOnly ? GROUND_DISTANCE : LABEL_DISTANCE;

    // This runs for every frame, so a new filter applies at once
    billboard.show = label.show = icaoAddress === selected || matchesFilter(data, useFilter.getState());

    if (icaoAddress === selected) {
      const { map } = useMap.getState();

      pathLayer.moveTail(data, position, altitude);
      if (map && useClickedPlane.getState().following) follow(map, position);
      // A bit closer to the camera, so the flight path is drawn below the icon and the callsign
      if (map) billboard.eyeOffset = label.eyeOffset = new Cartesian3(0, 0, -0.05 * Cartesian3.distance(map.camera.positionWC, position));
    }

    requestRender();
  },

  remove(icaoAddress: string) {
    const shapes = aircraft.get(icaoAddress);

    if (!shapes) return;

    shapes.group.billboards.remove(shapes.billboard);
    shapes.group.labels.remove(shapes.label);
    aircraft.delete(icaoAddress);

    if (icaoAddress === selected) {
      pathLayer.moveTail();
      useClickedPlane.getState().setFollowing(false);
    }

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
