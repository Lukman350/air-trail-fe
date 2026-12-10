import { PlaneIcon, TowerControl, Truck } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
import { useState } from 'react';
import aircraftLayer, { vehicleLayer } from '@/lib/map/layer/aircraftLayer';
import airportLayer from '@/lib/map/layer/airportLayer';

function useVisible(layer: { visible: boolean }) {
  const [visible, setVisible] = useState(layer.visible);

  const toggle = () => {
    layer.visible = !visible;
    setVisible(!visible);
  };

  return [visible, toggle] as const;
}

export default function LayerControls() {
  const [planesVisible, togglePlanes] = useVisible(aircraftLayer);
  const [airportsVisible, toggleAirports] = useVisible(airportLayer);
  const [vehiclesVisible, toggleVehicles] = useVisible(vehicleLayer);

  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="plane-layer">
        <AccordionTrigger className="cursor-pointer">
          <div className="flex justify-between items-center">
            <div className="flex gap-4 items-center">
              <Checkbox id="plane" onCheckedChange={togglePlanes} checked={planesVisible} />
              <div className="flex gap-2 items-center">
                <PlaneIcon className="size-4 md:size-6" />
                <Label htmlFor="plane" className="text-xs md:text-base font-medium">
                  Plane
                </Label>
              </div>
            </div>
          </div>
        </AccordionTrigger>
        <AccordionContent className="flex flex-col gap-4 text-balance">
          <p>Ini content</p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="airport-layer">
        <AccordionTrigger className="cursor-pointer">
          <div className="flex justify-between items-center">
            <div className="flex gap-4 items-center">
              <Checkbox id="airport" onCheckedChange={toggleAirports} checked={airportsVisible} />
              <div className="flex gap-2 items-center">
                <TowerControl className="size-4 md:size-6" />
                <Label htmlFor="airport" className="text-xs md:text-base font-medium">
                  Airport
                </Label>
              </div>
            </div>
          </div>
        </AccordionTrigger>
        <AccordionContent className="flex flex-col gap-4 text-balance">
          <p>Ini content</p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="vehicle-layer">
        <AccordionTrigger className="cursor-pointer">
          <div className="flex justify-between items-center">
            <div className="flex gap-4 items-center">
              <Checkbox id="vehicle" onCheckedChange={toggleVehicles} checked={vehiclesVisible} />
              <div className="flex gap-2 items-center">
                <Truck className="size-4 md:size-6" />
                <Label htmlFor="vehicle" className="text-xs md:text-base font-medium">
                  Airport vehicle
                </Label>
              </div>
            </div>
          </div>
        </AccordionTrigger>
        <AccordionContent className="flex flex-col gap-4 text-balance">
          <p>Ini content</p>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
