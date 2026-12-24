import { useClickedPlane, pathLayer } from '@/features/flight';
import { useFilter } from '@/features/filter';
import type { Cat021 } from '../model/cat021';
import { flightLevelToMeters, toRad } from '@/shared/lib/geo';
import { getIcons, type AircraftIcon } from '../model/icons';
import { getEmergency } from '../model/emergency';
import { getManeuver } from '../model/maneuver';
import { getLostTime } from '../model/estimate';
import { airlinerLength } from '../model/airliners';
import aircraftModels from './aircraftModels';
import { withoutOverlap } from '@/shared/lib/labels';
import { matchesFilter } from '@/features/filter/model/planeFilter';
import { rotors } from '../model/rotors';
import { BoundingSphere, Cartesian2, Cartesian3, Color, DistanceDisplayCondition, Ellipsoid, EllipsoidalOccluder, NearFarScalar } from '@cesium/core';
import { BillboardCollection, HorizontalOrigin, LabelCollection, LabelStyle, SceneTransforms, VerticalOrigin, type Billboard, type Label, type Scene } from '@cesium/engine';
import useMap, { requestRender } from '@/shared/map/useMap';
import { follow } from '@/shared/map/view';

const ICON_SIZE = 30;
const VEHICLE_SIZE = 20;
// The rotor is in the middle of the image, so there is empty space in front of the helicopter
const HELICOPTER_SIZE = 44;
// Degrees per millisecond. Much faster, and the blades seem to stand still or turn back.
const ROTOR_SPEED = 0.3;
// Day chart colours, as in index.css
const INK = Color.fromCssColorString('#1d3557');
// Teal, so vehicles never pass for aircraft
const VEHICLE = Color.fromCssColorString('#0d9488');
const SIGNAL = Color.fromCssColorString('#e8590c');
// Squawking an emergency
const EMERGENCY = Color.fromCssColorString('#d62828');
// Of an aircraft that no sensor sees now
const LOST_ALPHA = 0.45;

// From this distance in metres, icons shrink and callsigns are hidden
const FAR = 1_500_000;
const SCALE_BY_DISTANCE = new NearFarScalar(FAR, 1, 8_000_000, 0.6);
const LABEL_DISTANCE = new DistanceDisplayCondition(0, FAR);
// A tilted view from low reaches the horizon. From this many times the camera's height, icons shrink
// and fade, and at ten times that callsigns are hidden.
const NEAR_HEIGHTS = 5;
// Pixels of a callsign in bold 14 px, with its outline
const CHARACTER_WIDTH = 9;
const LABEL_HEIGHT = 18;

// Metres from the camera where a 3D model replaces the icon
const MODEL_DISTANCE = 10_000;
// Pixels. From further away the model is drawn too large, as an icon is.
const MODEL_SIZE = 34;
// Pixels between the middle of an icon and its callsign
const LABEL_OFFSET = 20;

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

const aircraft = new Map<string, { billboard: Billboard; rotor?: Billboard; label: Label; group: typeof planes; emergency?: boolean; isLost?: boolean; visible?: boolean; length?: number }>();

let selected: string | undefined;
let hovered: string | undefined;

/** The SVGs come in many sizes. Drawn on one small canvas size they stay sharp, and keep their shape. */
async function loadIcon(url: string, size: number) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 1.5;

  const scale = canvas.width / Math.max(image.width, image.height);
  const [width, height] = [image.width * scale, image.height * scale];
  canvas.getContext('2d')!.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);

  return canvas;
}

function drawRotor({ blades, length }: { blades: number; length: number }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = HELICOPTER_SIZE * 1.5;

  const half = canvas.width / 2;
  const context = canvas.getContext('2d')!;
  context.translate(half, half);
  context.lineCap = 'round';

  for (let blade = 0; blade < blades; blade++) {
    const angle = (blade * 2 * Math.PI) / blades;
    context.moveTo(0, 0);
    context.lineTo(Math.sin(angle) * length * half, -Math.cos(angle) * length * half);
  }

  // White takes the colour of the billboard, black stays an outline
  for (const [color, width] of [['black', 0.13], ['white', 0.08]] as const) {
    context.strokeStyle = color;
    context.lineWidth = width * half;
    context.stroke();
  }

  return canvas;
}

function updateStyle(icaoAddress?: string) {
  const shapes = icaoAddress && aircraft.get(icaoAddress);

  if (!shapes) return;

  const color = icaoAddress === selected ? SIGNAL : shapes.emergency ? EMERGENCY : shapes.group === vehicleLayer ? VEHICLE : INK;

  shapes.billboard.color = shapes.label.fillColor = shapes.isLost ? color.withAlpha(LOST_ALPHA) : color;
  if (icaoAddress !== selected) shapes.billboard.eyeOffset = shapes.label.eyeOffset = Cartesian3.ZERO;
  shapes.billboard.scale = icaoAddress === hovered ? 1.25 : 1;
  if (shapes.rotor) {
    shapes.rotor.color = shapes.billboard.color;
    shapes.rotor.scale = shapes.billboard.scale;
  }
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

    // The ground radar can call an aircraft a vehicle for a while: draw it again in the right group
    if (shapes && (shapes.group === vehicleLayer) !== !!data.vehicle) {
      shapes.group.billboards.remove(shapes.billboard);
      if (shapes.rotor) shapes.group.billboards.remove(shapes.rotor);
      shapes.group.labels.remove(shapes.label);
      shapes = undefined;
    }

    if (!shapes) {
      const group = data.vehicle ? vehicleLayer : planes;

      shapes = {
        group,
        // The id is what a click on the map returns
        billboard: group.billboards.add({
          id: icaoAddress,
          position,
          // Rotation is measured from north
          alignedAxis: Cartesian3.UNIT_Z,
        }),
        label: group.labels.add({
          id: icaoAddress,
          position,
          font: 'bold 14px "IBM Plex Sans", sans-serif',
          style: LabelStyle.FILL_AND_OUTLINE,
          outlineColor: Color.WHITE,
          outlineWidth: 3,
          horizontalOrigin: HorizontalOrigin.CENTER,
          verticalOrigin: VerticalOrigin.BOTTOM,
        }),
      };
      aircraft.set(icaoAddress, shapes);
      updateStyle(icaoAddress);
    }

    const { billboard, label } = shapes;
    const { map } = useMap.getState();
    const icon = data.vehicle ? 'vehicle' : getIcons(data.aircraftType || 'A320').icon;

    if (billboard.image !== icon) {
      const rotor = data.vehicle ? undefined : rotors[icon as AircraftIcon];
      const size = data.vehicle ? VEHICLE_SIZE : rotor ? HELICOPTER_SIZE : ICON_SIZE;
      const url = rotor ? `/assets/icons/helicopters/${icon}.svg` : `${import.meta.env.VITE_API_URL}/aircraft/${icon}.svg`;

      billboard.width = billboard.height = size;
      label.pixelOffset = new Cartesian2(0, rotor ? -26 : -LABEL_OFFSET);
      billboard.setImage(icon, () => loadIcon(url, size));

      if (shapes.rotor) shapes.group.billboards.remove(shapes.rotor);
      shapes.rotor = rotor && shapes.group.billboards.add({ id: icaoAddress, position, width: size, height: size });
      shapes.rotor?.setImage(`rotor-${icon}`, () => drawRotor(rotor!));
      updateStyle(icaoAddress);
    }

    const emergency = !!getEmergency(data);

    const isLost = getLostTime(data) !== undefined;

    if (shapes.emergency !== emergency || shapes.isLost !== isLost) {
      shapes.emergency = emergency;
      shapes.isLost = isLost;
      updateStyle(icaoAddress);
    }

    billboard.position = label.position = position;
    billboard.rotation = -toRad(data.heading ?? 0);
    const maneuver = getManeuver(data);
    label.text = (data.callsign?.trim() || 'N/A') + (emergency ? ` ${data.mode3A}` : '') + (maneuver ? ` · ${maneuver}` : '');

    const nearOnly = data.onGround && icaoAddress !== selected;
    // Cesium's types do not allow undefined, which means no limit
    billboard.distanceDisplayCondition = (nearOnly ? GROUND_DISTANCE : undefined)!;
    label.distanceDisplayCondition = nearOnly ? GROUND_DISTANCE : LABEL_DISTANCE;

    // This runs for every frame, so a new filter applies at once. arrange shows the label, or a model instead.
    shapes.visible = billboard.show = icaoAddress === selected || emergency || !!data.near || matchesFilter(data, useFilter.getState());

    shapes.length = data.vehicle ? undefined : airlinerLength(data.aircraftType);

    if (icaoAddress === selected) {
      pathLayer.moveTail(data, position, altitude);
      if (map && useClickedPlane.getState().following) follow(map, position);
      // A bit closer to the camera, so the flight path is drawn below the icon and the callsign
      if (map) billboard.eyeOffset = label.eyeOffset = new Cartesian3(0, 0, -0.05 * Cartesian3.distance(map.camera.positionWC, position));
    }

    const { rotor } = shapes;

    if (rotor) {
      rotor.position = position;
      rotor.show = billboard.show;
      rotor.distanceDisplayCondition = billboard.distanceDisplayCondition;
      if (!data.onGround) rotor.rotation = toRad((Date.now() * ROTOR_SPEED) % 360);
      // Just above the helicopter
      if (map) rotor.eyeOffset = new Cartesian3(0, 0, billboard.eyeOffset.z - 0.001 * Cartesian3.distance(map.camera.positionWC, position));
    }

    requestRender();
  },

  remove(icaoAddress: string) {
    const shapes = aircraft.get(icaoAddress);

    if (!shapes) return;

    shapes.group.billboards.remove(shapes.billboard);
    if (shapes.rotor) shapes.group.billboards.remove(shapes.rotor);
    shapes.group.labels.remove(shapes.label);
    aircraft.delete(icaoAddress);

    if (icaoAddress === selected) {
      pathLayer.moveTail();
      useClickedPlane.getState().setFollowing(false);
    }

    requestRender();
  },

  /** Shrinks and fades far aircraft, draws near ones in 3D, and hides callsigns that would cover nearer ones. Runs before each render. */
  arrange(scene: Scene) {
    const { camera } = scene;
    const near = NEAR_HEIGHTS * camera.positionCartographic.height;
    const far = near * 10;
    // From high up, the fixed sizes apply
    const isLow = near < FAR;
    const scale = isLow ? new NearFarScalar(near, 1, far, 0.5) : SCALE_BY_DISTANCE;
    const translucency = isLow ? new NearFarScalar(near, 1, far, 0.4) : undefined;
    const occluder = new EllipsoidalOccluder(Ellipsoid.WGS84, camera.positionWC);
    const labels = [];
    const models = new Set<string>();

    for (const [icaoAddress, { billboard, rotor, label, group, emergency, visible, length }] of aircraft) {
      const isSelected = icaoAddress === selected;
      const distance = Cartesian3.distance(camera.positionWC, billboard.position);
      const isModel = !!(length && visible && group.visible && distance < MODEL_DISTANCE);

      billboard.show = !!visible;
      if (isModel) {
        const pixel = camera.getPixelSize(new BoundingSphere(billboard.position, 0), scene.canvas.clientWidth, scene.canvas.clientHeight);
        const size = Math.max(length, MODEL_SIZE * pixel);

        models.add(icaoAddress);
        billboard.show = !aircraftModels.draw(scene, icaoAddress, { position: billboard.position, heading: -billboard.rotation, length: size, color: billboard.color });
        // Above the model, which grows when the camera comes closer
        label.pixelOffset = new Cartesian2(0, -Math.max(LABEL_OFFSET, size / pixel / 2 + 8));
      } else if (length) {
        label.pixelOffset = new Cartesian2(0, -LABEL_OFFSET);
      }

      // Cesium's types do not allow undefined, which means the same size at any distance
      for (const icon of rotor ? [billboard, rotor] : [billboard]) {
        icon.scaleByDistance = (isSelected ? undefined : scale)!;
        icon.translucencyByDistance = (isSelected ? undefined : translucency)!;
      }

      label.show = false;

      const isFar = distance > Math.min(label.distanceDisplayCondition.far, far) && !isSelected;

      if (!group.visible || !visible || isFar || !occluder.isPointVisible(billboard.position)) continue;

      const point = SceneTransforms.worldToWindowCoordinates(scene, billboard.position);

      if (!point) continue;

      labels.push({
        label,
        // The selected aircraft first, then the hovered one, emergencies, and the nearest
        order: isSelected ? -3 : icaoAddress === hovered ? -2 : emergency ? -1 : distance,
        x: point.x,
        y: point.y + label.pixelOffset.y - LABEL_HEIGHT / 2,
        width: label.text.length * CHARACTER_WIDTH + 6,
        height: LABEL_HEIGHT,
      });
    }

    aircraftModels.keep(scene, models);

    for (const { label } of withoutOverlap(labels.sort((a, b) => a.order - b.order))) label.show = true;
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
