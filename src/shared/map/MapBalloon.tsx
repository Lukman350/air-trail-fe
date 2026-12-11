import { useEffect, useRef, type ReactNode } from 'react';
import type { Cartesian3 } from '@cesium/core';
import { SceneTransforms, type CesiumWidget } from '@cesium/engine';

// The search bar covers the top of the screen, and the dock the bottom
const TOP = 72;
const BOTTOM = 88;

interface Props {
  map: CesiumWidget;
  position: Cartesian3;
  children: ReactNode;
}

/** Details above a position on the map, following it while the map moves. */
export default function MapBalloon({ map, position, children }: Props) {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const removeListener = map.scene.postRender.addEventListener(() => {
      const point = SceneTransforms.worldToWindowCoordinates(map.scene, position);

      if (!element.current || !point) return;

      // Above the position, else below it, else under the search bar
      const height = element.current.offsetHeight;
      const above = point.y - 15 - height;
      const below = point.y + 15;
      const top = above >= TOP ? above : below + height <= window.innerHeight - BOTTOM ? below : TOP;
      element.current.style.transform = `translate(${point.x}px, ${top}px) translate(-50%, 0)`;
    });

    map.scene.requestRender();

    return removeListener;
  }, [map, position]);

  return (
    <div ref={element} className="absolute left-0 top-0 z-20">
      {children}
    </div>
  );
}
