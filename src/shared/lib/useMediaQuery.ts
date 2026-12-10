import { useSyncExternalStore } from 'react';

/** Whether a CSS media query matches, updated when it changes. */
export default function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => matchMedia(query).matches
  );
}

/** Desktop layout: panels beside the map, not over it. */
export const DESKTOP = '(min-width: 768px)';
