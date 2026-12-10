import icon from '@/assets/icons/airport.svg';
import type { Airport } from '@/services/useAirport';
import { Cartesian3 } from '@cesium/core';
import { BillboardCollection } from '@cesium/engine';
import { requestRender } from '@/shared/map/useMap';

const billboards = new BillboardCollection({ show: false });

const airportLayer = {
  primitives: [billboards],

  get visible() {
    return billboards.show;
  },
  set visible(visible: boolean) {
    billboards.show = visible;
    requestRender();
  },

  setAirports(airports: Airport[]) {
    billboards.removeAll();

    for (const airport of airports) {
      // The id is what a click on the map returns
      billboards.add({ id: airport, image: icon, width: 26, height: 26, position: getAirportPosition(airport) });
    }

    requestRender();
  },
};

export const getAirportPosition = ({ longitude, latitude }: Airport) => Cartesian3.fromDegrees(longitude, latitude);

export default airportLayer;
