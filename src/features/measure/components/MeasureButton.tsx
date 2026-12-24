import { Ruler } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { usePlaneSheet } from '@/features/flight';
import { describeMeasure } from '../model/measure';
import useMeasure from '../store';

/** Switches measuring on and off, above the button that shows all of Indonesia, with the result beside it. */
export default function MeasureButton() {
  const { active, points, toggle } = useMeasure();
  // The plane sheet covers the right 24rem
  const sheetOpen = usePlaneSheet((state) => state.open);
  const [from, to] = points;
  const result = to && describeMeasure(from, to);

  return (
    <div className={`absolute bottom-38 right-4 md:bottom-20 ${sheetOpen ? 'max-md:hidden md:right-100' : ''} z-[1000] flex items-center gap-2`}>
      <div role="status">
        {active && (
          <div className="rounded-2xl border border-line bg-white px-4 py-2 text-sm shadow-lg">
            {result ? (
              <>
                <p className="font-mono font-medium">{result.distance}</p>
                <p className="text-xs text-muted-foreground">
                  {['Course ' + result.course, result.time].filter(Boolean).join(' · ')}
                </p>
              </>
            ) : (
              <p>{from ? 'Choose the second point' : 'Choose two points on the map'}</p>
            )}
          </div>
        )}
      </div>
      <Button
        variant="outline"
        size="icon"
        aria-label="Measure distance"
        aria-pressed={active}
        title="Measure distance"
        className={`size-11 shrink-0 cursor-pointer rounded-full border-line shadow-lg ${active ? 'bg-ink text-white hover:bg-ink/90 hover:text-white' : 'bg-white'}`}
        onClick={toggle}
      >
        <Ruler className="size-5" aria-hidden />
      </Button>
    </div>
  );
}
