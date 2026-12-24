import { HeadingPitchRoll, type Cartesian3, type Color } from '@cesium/core';
import { ColorBlendMode, Model, Transforms, type Scene } from '@cesium/engine';
import { requestRender } from '@/shared/map/useMap';

const URL = '/assets/models/airplane.glb';

export interface NearAircraft {
  position: Cartesian3;
  /** Radians, clockwise from north */
  heading: number;
  /** Metres on the map */
  length: number;
  color: Color;
}

// null while loading
const models = new Map<string, Model | null>();
const wanted = new Map<string, NearAircraft>();
const orientation = new HeadingPitchRoll();

async function load(scene: Scene, icaoAddress: string) {
  models.set(icaoAddress, null);

  try {
    const model = await Model.fromGltfAsync({ url: URL, id: icaoAddress, colorBlendMode: ColorBlendMode.MIX, colorBlendAmount: 0.7 });

    if (!wanted.has(icaoAddress)) {
      model.destroy();
      models.delete(icaoAddress);
      return;
    }
    scene.primitives.add(model);
    models.set(icaoAddress, model);
    model.readyEvent.addEventListener(requestRender);
  } catch (err) {
    // Its entry stays, so this is not tried again every frame; the icon stays too
    console.warn('Failed to load the 3D aircraft', err);
  }
  requestRender();
}

/** Aircraft close to the camera as 3D models, each with the aircraft's address as id for clicks. */
const aircraftModels = {
  /** Draws the aircraft as a model. False until it is loaded: keep the icon. */
  draw(scene: Scene, icaoAddress: string, near: NearAircraft) {
    wanted.set(icaoAddress, near);

    const model = models.get(icaoAddress);

    if (model === undefined) load(scene, icaoAddress);
    if (!model) return false;

    // Cesium turns the nose to the east at heading 0
    orientation.heading = near.heading - Math.PI / 2;
    Transforms.headingPitchRollToFixedFrame(near.position, orientation, undefined, undefined, model.modelMatrix);
    // The model is 1 m long
    model.scale = near.length;
    model.color = near.color;

    return model.ready;
  },

  remove(scene: Scene, icaoAddress: string) {
    if (!wanted.delete(icaoAddress)) return;

    const model = models.get(icaoAddress);

    if (!model) return;

    // Also destroys it
    scene.primitives.remove(model);
    models.delete(icaoAddress);
  },

  /** Removes the models of all aircraft but these. */
  keep(scene: Scene, icaoAddresses: Set<string>) {
    for (const icaoAddress of [...wanted.keys()]) {
      if (!icaoAddresses.has(icaoAddress)) this.remove(scene, icaoAddress);
    }
  },
};

export default aircraftModels;
