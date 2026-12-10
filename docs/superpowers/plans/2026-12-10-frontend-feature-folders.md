# Frontend feature folders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganise `src/` into `app/`, `features/` and `shared/`, split the files that do several jobs, and enforce the boundaries with ESLint, without any visible change.

**Architecture:** Files move with `git mv`, and a one-off codemod rewrites every import that points at a moved file. Each feature gets an `index.ts` that is its only entry for other code. Splits move existing code into new files; they do not redesign it.

**Tech Stack:** React 19, TypeScript, Vite, zustand, axios, CesiumJS, Tailwind/shadcn, bun test, ESLint flat config.

**Spec:** `docs/superpowers/specs/2026-12-10-frontend-clean-architecture-design.md`

## Global Constraints

- No visible change and no change of behaviour.
- No backend change; no new runtime dependency.
- Move files with `git mv`; keep line endings as they are.
- Keep the `@/` alias (`@/*` → `./src/*`).
- Keep exported names (`useCat021`, `Cat021`, `selectPlane`, ...). Only locations change, except where a task says otherwise.
- Every task ends green: `bunx tsc -b`, `bunx eslint .`, `bun test` (43 tests) and the smoke check, then one commit.
- Branch: `refactor/feature-folders`. Commit messages `refactor(<scope>): ...`, no attribution lines. Stage files by name.
- Never stage `.env`, `bunfig.toml` or `public/assets/icons/3d/`.

## Review Focus

1. **Import cycles through `index.ts` files.** `traffic` and `flight` import each other, and some modules call a store at load time (`useClickedPlane.subscribe`, `useCat021.subscribe`). A cycle can make that binding undefined at load and the page white. Expected: the page loads with no exception. Pinned by the smoke check in every task.
2. **Switching planes quickly in the sheet.** After the fetching moves into hooks, an answer for the previous plane must still be ignored. Expected: the sheet never shows the old plane's photo or route. Pinned in Task 3, step 6.
3. **Playback after its split.** Start, seek outside the loaded range, and Back to live must behave as before. Pinned in Task 5, step 4.
4. **Live traffic after playback.** Stopping playback must reconnect the socket once, not twice. Pinned in Task 5, step 4.
5. **Production build.** Vite resolves some imports differently from `tsc` (the `.svg` and `.png` assets). Expected: `bun run build` succeeds. Pinned in Task 7.

## Tools for every task

Two scripts in the session scratchpad, not committed. Task 1 creates them.

**`move.mjs <mapping.json>`.** The mapping is `{ "src/old/path.ts": "src/new/path.ts", ... }`. For each pair it:
- runs `git mv`;
- rewrites, in every `.ts` and `.tsx` file under `src/` and `tests/`, each import whose target resolves to the old file. It recognises `@/...` and relative specifiers, with and without an extension.

The new specifier is:
- relative, when the importer and the target are in the same `src/features/<name>/` folder;
- otherwise `@/` plus the new path, without the extension.

It keeps the file's line endings.

**`smoke.mjs`.** This uses the CDP setup from earlier sessions (backend on port 8099, Vite on port 3000, headless Edge on port 9333). It:
- loads `http://localhost:3000/`, waits 30 s and prints the page's own exceptions (ignoring `chrome-extension://`);
- prints the number of aircraft in the traffic store;
- clicks one aircraft and prints the sheet's title.

It passes with no exceptions, over 100 aircraft and a callsign as the title.

---

### Task 1: shared/ and the tools

**Files:**
- Move:
  - `src/components/ui/*` → `src/shared/ui/*`
  - `src/lib/utils.ts` → `src/shared/lib/cn.ts`
  - `src/utils/axiosApi.ts` → `src/shared/api/http.ts`
  - `src/utils/websocket_client.ts` → `src/shared/api/websocket.ts`
  - `src/utils/geo.ts` → `src/shared/lib/geo.ts`
  - `src/utils/labels.ts` → `src/shared/lib/labels.ts`
  - `src/lib/map/useMap.ts` → `src/shared/map/useMap.ts`
  - `src/lib/map/view.ts` → `src/shared/map/view.ts`
- Merge: `src/utils/helper.ts` (`lerp`, `interpolateLatLng`) into `src/shared/lib/geo.ts`; delete `helper.ts` and point its importers at `geo`.
- Modify: `components.json` aliases: `components` → `@/shared`, `ui` → `@/shared/ui`, `utils` → `@/shared/lib/cn`, `lib` → `@/shared/lib`, `hooks` → `@/shared/hooks`.
- Modify: `src/shared/map/view.ts`. Export `getOffset`. Move `follow` and the `useClickedPlane.subscribe` that unfollows to a new `src/hooks/follow.ts`, which goes to `flight/` in Task 3. Afterwards `shared/` imports nothing outside `shared/`.

**Interfaces:**
- Produces: `@/shared/api/http` (default: the axios instance), `@/shared/api/websocket` (`WebSocketClient`), `@/shared/lib/cn` (`cn`), `@/shared/lib/geo`, `@/shared/lib/labels`, `@/shared/map/useMap` (default `useMap`, `requestRender`), `@/shared/map/view` (`IndonesiaBound`, `getOffset`, `panTo`).

- [ ] **Step 1:** Write `move.mjs` and `smoke.mjs` as described above.
- [ ] **Step 2:** Run `smoke.mjs` on the current code to get the baseline. Expected: no exceptions, over 100 aircraft, a callsign.
- [ ] **Step 3:** Run `move.mjs` with this task's mapping, then make the merge and the `view.ts` split.
- [ ] **Step 4:** Check that `shared/` imports nothing outside itself.
  - Run: `grep -rn "from '@/\(features\|app\|hooks\|services\|utils\|components\|lib\)" src/shared`
  - Expected: no output.
- [ ] **Step 5:** Run `bunx tsc -b && bunx eslint . && bun test`, then `smoke.mjs`. Expected: all green, and the smoke result is as in step 2.
- [ ] **Step 6:** Commit `refactor(shared): move the HTTP, map and UI basics to shared/`.

### Task 2: traffic

**Files:**
- Move:
  - `src/services/useCat021.ts` → `src/features/traffic/store.ts`
  - `src/hooks/aircraftInterpolator.ts` → `src/features/traffic/model/interpolator.ts`
  - `src/utils/icons.ts`, `rotors.ts`, `similarIcons.ts`, `emergency.ts` → `src/features/traffic/model/`
  - `src/hooks/useBBox.ts` → `src/features/traffic/bbox.ts`
  - `src/lib/map/layer/aircraftLayer.ts` → `src/features/traffic/map/aircraftLayer.ts`
  - `src/components/EmergencyAlert.tsx` → `src/features/traffic/components/EmergencyAlert.tsx`
- Create: `src/features/traffic/model/cat021.ts`, holding `Cat021`, `Cat021Message` and `BBox`, moved out of the store and `bbox.ts`.
- Create: `src/features/traffic/socket.ts`, holding the WebSocket and `onMessageReceived`, moved out of the store.
- Create: `src/features/traffic/index.ts`.
- Modify `store.ts`:
  - remove `ws`, `connect`, `disconnect`, and the unused `getBBox` and `cleanupOutsideBBox`;
  - move the `useCat021.subscribe` that refreshes the selected plane to `src/hooks/useClickedPlane.ts`, which goes to `flight/` in Task 3. It stays a subscription to `useCat021`.
- Delete: `bbox.ts` if `useBBox` has no importer other than the removed `getBBox`.

**Interfaces:**
- Produces from `@/features/traffic`:
  - `useCat021`, with `aircrafts`, `interpolator`, `updateAircrafts`, `remove`, `startInterpolation` and `stopInterpolation`;
  - types `Cat021`, `Cat021Message`, `BBox`;
  - `connectTraffic(): void`, which opens the socket once. A second call while it is open does nothing, as `connect` did.
  - `disconnectTraffic(): void`, which closes the socket and stops and clears the interpolator, as `disconnect` did.
  - `aircraftLayer`, `vehicleLayer`, `getEmergency`, `EmergencyAlert`, and the icon exports that other code imports.
- `index.ts` re-exports exactly what files outside `features/traffic/` import. Find it with `grep -rn "features/traffic" src`.

- [ ] **Step 1:** Run `move.mjs` with the mapping. Then make the type, socket and store changes, and update the callers: `App.tsx` and `usePlayback.ts` call `connectTraffic` and `disconnectTraffic`.
- [ ] **Step 2:** Write `index.ts`. Change imports from outside the feature to `@/features/traffic`, and imports inside it to relative paths.
- [ ] **Step 3:** Run the checks and `smoke.mjs`. Expected: all green.
- [ ] **Step 4:** Commit `refactor(traffic): live aircraft in features/traffic, socket apart from the store`.

### Task 3: flight

**Files:**
- Move:
  - `src/utils/flightPhase.ts`, `flightProgress.ts`, `flightTimes.ts`, `flightRoute.ts` → `src/features/flight/model/`
  - `src/hooks/useClickedPlane.ts` → `src/features/flight/store/selection.ts`
  - `src/hooks/usePlaneSheet.ts` → `src/features/flight/store/sheet.ts`
  - `src/services/flightPath.ts` → `src/features/flight/store/path.ts`
  - `src/hooks/useWaypoint.ts` → `src/features/flight/store/waypoints.ts`
  - `src/hooks/follow.ts` → `src/features/flight/follow.ts`
  - `src/services/selectPlane.ts` → `src/features/flight/selectPlane.ts`
  - `src/lib/map/layer/pathLayer.ts`, `routeLayer.ts` → `src/features/flight/map/`
  - `src/components/PlaneSheet.tsx`, `FlightCard.tsx`, `ButtonLocate.tsx` → `src/features/flight/components/`
- Create:
  - `src/features/flight/model/aftn.ts`: `AftnResponse`, `AftnAirport`, `JetPhotoImage` and `JetPhotosResponse`, from `sheet.ts`.
  - `src/features/flight/model/waypoint.ts`: `Waypoint`.
  - `src/features/flight/api.ts`.
  - `src/features/flight/hooks/usePlanePhotos.ts`, `useFlightPlan.ts` and `useFlightRoute.ts`.
  - `src/features/flight/components/PhotoCarousel.tsx`, `PlaneDetails.tsx` and `FlightCardSkeleton.tsx`.
  - `src/features/flight/index.ts`.
- Modify `sheet.ts`:
  - keep `open`, `aftn`, `usualRoute`, `toggle`, `openSheet`, `closeSheet` and `setAftn`;
  - remove `photos`, `setPhotos`, `plane`, `setPlane` and the three fetch actions.

**Interfaces:**
- `api.ts`, on `@/shared/api/http`. The JSON shapes are those of the backend CLAUDE.md.
  - `fetchJetPhotos(registration: string): Promise<JetPhotoImage[]>` returns `[]` when `Images` is null.
  - `fetchAftn(callsign: string): Promise<AftnResponse>` rejects on 404.
  - `fetchUsualRoute(callsign: string): Promise<string[]>` rejects on 404.
  - `fetchPath(icao: string): Promise<PathPoint[]>`.
  - `fetchWaypoints(): Promise<Waypoint[]>`.
- `usePlanePhotos(registration?: string): { photos: JetPhotoImage[]; loading: boolean }`.
  - Holds the photo state itself.
  - Ignores an answer for a registration that is no longer the current one. This is the `active` flag of today's effect, which replaces the check in `fetchJetPhotos`.
- `useFlightPlan(plane?: Cat021): boolean`.
  - Returns `true` while AFTN and the usual route load.
  - Writes into `sheet.ts` with `setAftn`, and sets `usualRoute`.
  - Ignores an answer for a callsign that is no longer the selected one.
  - It is today's second effect and its `routeLoading`.
- `useFlightRoute(plane: Cat021)` returns `{ leg, plan, origin, target, progress, times, now, planSummary }`.
  - These are the values `FlightCard` computes today, with the same types.
  - It also runs the waypoint fetch and the `routeLayer.set` effect.
- `PhotoCarousel({ registration, photos, loading })`, `PlaneDetails({ plane, emergency })` and `FlightCardSkeleton()`.
- From `@/features/flight`: `useClickedPlane`, `usePlaneSheet`, `selectPlane`, `loadPath`, `updatePath`, `setPlaybackPath`, `PathPoint`, `getFlightPhase`, `timeOf`, `formatDuration`, `getFlightTimes`, `findLeg`, `getFlightProgress`, `LatLon`, `PlaneSheet`, `ButtonLocate`, plus whatever else outside code imports.

- [ ] **Step 1:** Run `move.mjs` with the mapping, then move the types to `model/`.
- [ ] **Step 2:** Write `api.ts`, and change `path.ts` and `waypoints.ts` to call it.
- [ ] **Step 3:** Split `PlaneSheet.tsx` into `usePlanePhotos`, `useFlightPlan`, `PhotoCarousel` and `PlaneDetails`. `PlaneSheet` keeps the sheet frame, the header, Follow, the playback button and the layout.
- [ ] **Step 4:** Split `FlightCard.tsx` into `useFlightRoute` and `FlightCardSkeleton`. `FlightCard` keeps `TimeRow` and the markup.
- [ ] **Step 5:** Write `index.ts`. Change imports from outside to `@/features/flight`, and imports inside to relative paths. Then run the checks and `smoke.mjs`. Expected: all green.
- [ ] **Step 6:** Review Focus 2. In the smoke browser, click plane A, then within 300 ms plane B. Do this with network latency set to 2 s (`Network.emulateNetworkConditions`).
  - Expected: after 6 s the sheet title, the photo credit and the route card all belong to B.
- [ ] **Step 7:** Commit `refactor(flight): the selected aircraft in features/flight, fetching in api.ts and hooks`.

### Task 4: airport

**Files:**
- Move:
  - `src/utils/airportTraffic.ts`, `metar.ts` → `src/features/airport/model/`
  - `src/services/useAirport.ts` → `src/features/airport/store/airports.ts`
  - `src/services/useRoutes.ts` → `src/features/airport/store/routes.ts`
  - `src/lib/map/layer/airportLayer.ts` → `src/features/airport/map/airportLayer.ts`
  - `src/components/AirportBalloon.tsx`, `AirportBoard.tsx`, `AirportWeather.tsx` → `src/features/airport/components/`
  - `src/components/LabelAirport.tsx` → `src/features/airport/components/AirportCard.tsx`, with the component renamed `AirportCard`.
- Create: `src/features/airport/model/airport.ts` (`Airport`, `WorldAirport`, from the store), `src/features/airport/api.ts` and `src/features/airport/index.ts`.

**Interfaces:**
- `api.ts`:
  - `fetchAirports(): Promise<Airport[]>`;
  - `fetchWorldAirports(): Promise<Record<string, WorldAirport>>`, with the `fetch('/assets/data/airports.json')` that is there today;
  - `fetchRoutes(callsigns: string[]): Promise<Record<string, string[]>>`, one request, the caller batches;
  - `fetchMetar(icao: string): Promise<Metar>`, which rejects on 404.
- The stores and `AirportWeather` call these instead of axios.
- From `@/features/airport`: `useAirport`, `Airport`, `WorldAirport`, `airportLayer`, `getAirportPosition`, `AirportBalloon`, plus whatever else outside code imports.

- [ ] **Step 1:** Run `move.mjs`, move the types, write `api.ts`, and change the stores and `AirportWeather` to use it.
- [ ] **Step 2:** Write `index.ts` and fix the imports, as in the earlier tasks.
- [ ] **Step 3:** Run the checks and `smoke.mjs`. Also open the WIII balloon with the earlier `wx.mjs` and check that the arrivals, departures and METAR lines are as before.
- [ ] **Step 4:** Commit `refactor(airport): airports in features/airport`.

### Task 5: playback

**Files:**
- Move:
  - `src/utils/playback.ts` → `src/features/playback/model/playback.ts`
  - `src/services/usePlayback.ts` → `src/features/playback/store.ts`
  - `src/components/PlaybackPanel.tsx` → `src/features/playback/components/PlaybackPanel.tsx`
- Create: `src/features/playback/api.ts`, `loader.ts`, `clock.ts` and `index.ts`.

**Interfaces:**
- `api.ts`:
  - `fetchPlayback(from: number, to: number, icao?: string): Promise<PlaybackTrack[]>`;
  - `fetchFlights(callsign: string): Promise<FlightSummary[]>`.
- `loader.ts` holds today's module state for `tracks`, `loadedStart`, `loadedEnd`, `loading` and `session`, with `CHUNK`, `BEFORE` and `PREFETCH` unchanged. It exports:
  - `load(from: number, end: number, icao?: string): Promise<void>`;
  - `reload(time: number, end: number, icao?: string): void`;
  - `forget(): void`, which bumps the session and empties the tracks;
  - `tracks(): Map<string, PlaybackTrack>`;
  - `loaded(): { start: number; end: number; loading: boolean }`.
  - It does not import the store.
- `clock.ts` holds `frame`, `lastFrame`, `lastStore` and `shown`, and today's `tick` body unchanged. It exports:
  - `startClock(): void`, which cancels any frame, sets `lastFrame` and requests a frame;
  - `stopClock(): void`;
  - `clearMap(): void`.
- `store.ts` keeps the state and the actions with the same names and behaviour. It calls the loader, the clock and the api.
- From `@/features/playback`: `usePlayback`, `PlaybackPanel`.

- [ ] **Step 1:** Run `move.mjs`, then split the store into `api.ts`, `loader.ts`, `clock.ts` and `store.ts`.
- [ ] **Step 2:** Write `index.ts`, fix the imports, run the checks and `smoke.mjs`.
- [ ] **Step 3:** Check that `store.ts`, `loader.ts` and `clock.ts` are each under 200 lines: `wc -l src/features/playback/*.ts`.
- [ ] **Step 4:** Review Focus 3 and 4, in the smoke browser:
  - Start playback from one hour ago for 30 minutes. Expected: over 50 aircraft after 10 s.
  - Seek to 25 minutes after the start. Expected: the slider time is there, and aircraft are shown after 3 s.
  - Back to live. Expected: over 100 aircraft after 15 s, and the backend log shows one new WebSocket connection, not two.
- [ ] **Step 5:** Commit `refactor(playback): store, loader and clock apart`.

### Task 6: search, filter, layers and app/

**Files:**
- Move:
  - `src/components/Search.tsx` → `src/features/search/components/Search.tsx`
  - `src/utils/planeFilter.ts` → `src/features/filter/model/planeFilter.ts`
  - `src/hooks/useFilter.ts` → `src/features/filter/store.ts`
  - `src/components/FilterPanel.tsx` → `src/features/filter/components/FilterPanel.tsx`
  - `src/components/LayerControls.tsx` → `src/features/layers/components/LayerControls.tsx`
  - `src/App.tsx` → `src/app/App.tsx`
  - `src/lib/map/Map.tsx` → `src/app/MapView.tsx`, with the component renamed `MapView`
  - `src/components/Panel.tsx` → `src/app/panels/Panel.tsx`
  - `src/hooks/usePanel.ts` → `src/app/panels/usePanel.ts`
- Create: `src/app/panels/panels.ts` with `PANEL_LIST`, and `index.ts` for `search`, `filter` and `layers`.
- Delete: `src/utils/contants.ts` (`SVG_CACHE` is unused). Delete the empty `components/`, `hooks/`, `services/`, `utils/` and `lib/` folders.
- Modify: `src/main.tsx` imports `./app/App`.

**Interfaces:**
- `@/features/search`: `Search`.
- `@/features/filter`: `FilterPanel`, `useFilter`, `NO_FILTER`, `PlaneFilter`, plus the `planeFilter` functions other code imports (`searchPlanes`, `findFlight`, `getFlightId`, ...).
- `@/features/layers`: `LayerControls`.

- [ ] **Step 1:** Run `move.mjs`, create `panels.ts` and the three `index.ts` files, and delete the old files and folders.
- [ ] **Step 2:** Check that the old folders are gone.
  - Run: `ls src`
  - Expected: `app`, `assets`, `features`, `index.css`, `main.tsx`, `shared`, `vite-env.d.ts`.
- [ ] **Step 3:** Run the checks and `smoke.mjs`. Open the Filter, Layers and Playback panels, and search for a callsign. Expected: each panel opens, and the search lists the plane.
- [ ] **Step 4:** Commit `refactor(app): compose the features in app/`.

### Task 7: rules, docs and the final check

**Files:**
- Modify: `eslint.config.js`. Add three config objects after the existing one:

```js
{
  files: ['src/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': ['error', { patterns: [{ group: ['@/features/*/*'], message: 'Import a feature through its index.ts.' }] }],
  },
},
{
  files: ['src/shared/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': ['error', { patterns: [{ group: ['@/features', '@/features/*', '@/features/*/*', '@/app', '@/app/*'], message: 'shared/ must not depend on features or app.' }] }],
  },
},
{
  files: ['src/features/*/model/**/*.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: ['react', 'zustand', 'axios'],
        patterns: [
          { group: ['@cesium/*'], message: 'model/ holds pure logic.' },
          { group: ['@/features/*/*'], message: 'Import a feature through its index.ts.' },
        ],
      },
    ],
  },
},
```

- Modify: `CLAUDE.md`. Replace the description of the old folders with the structure, the table of parts from the spec, and the three rules.
- Modify: `tests/*.test.ts` if any import still points at an old path. `tests/` stays flat and may import deep paths, because the rules only cover `src/`.

- [ ] **Step 1:** Add the rules, then run `bunx eslint .` and fix every violation. Imports were already moved to the indexes in Tasks 2–6, so only leftovers should remain.
- [ ] **Step 2:** Check that the rules work.
  - Add `import { useCat021 } from '@/features/traffic/store';` to `src/app/App.tsx`, then run `bunx eslint src/app/App.tsx`.
  - Expected: the error "Import a feature through its index.ts."
  - Remove the line again.
- [ ] **Step 3:** Run `bun run build`. Expected: `vite build` finishes with no error (Review Focus 5).
- [ ] **Step 4:** Check file sizes.
  - Run: `find src -name "*.ts*" ! -path "*/shared/ui/*" ! -name icons.ts | xargs wc -l | sort -n | tail -5`
  - Expected: none over about 200 lines. `features/traffic/map/aircraftLayer.ts` (313) may split its style and rotor drawing into `aircraftStyle.ts` if that keeps the frame code unchanged. Otherwise it stays, with a note in CLAUDE.md.
- [ ] **Step 5:** Final checks: `bunx tsc -b && bunx eslint . && bun test` (43 pass), and `smoke.mjs`. Then repeat Task 3 step 6, Task 4 step 3 and Task 5 step 4.
- [ ] **Step 6:** Update CLAUDE.md, then commit `refactor(lint): enforce the feature boundaries, and document the structure`.
