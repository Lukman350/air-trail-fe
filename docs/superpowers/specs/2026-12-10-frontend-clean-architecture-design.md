# Frontend clean architecture

Date: 2026-12-10. Status: waiting for approval.

## Why

Air Trail is the owner's public portfolio. Recruiters and developers will open the repository as well as the app. Today it is hard to read: the folders mix kinds of code, and the largest files each do several jobs. The goal is a structure where a reader finds everything about one subject in one place, and where logic can be reused and tested on its own.

This is the first of three projects, in this order: frontend structure (this document), backend structure, then a UI/UX revamp. The revamp will rewrite most components, so they should land in the new structure once.

## What is wrong today

- **Folders by kind, used inconsistently.** `hooks/` holds zustand stores and a class (`aircraftInterpolator`). `services/` also holds stores. `utils/` mixes pure flight logic (`flightTimes`, `airportTraffic`) with HTTP and WebSocket clients and with React panel wiring (`contants.ts`, misspelled, which imports components).
- **Data fetching everywhere.** axios is called from five stores (`usePlayback`, `usePlaneSheet`, `useRoutes`, `useAirport`, `flightPath`), from `useWaypoint` and from a component (`AirportWeather`).
- **Types live inside stores.** `Cat021` is in `services/useCat021.ts`, `AftnResponse` in `hooks/usePlaneSheet.ts`.
- **Files with several jobs.**
  - `PlaneSheet.tsx` (230 lines): photo and AFTN fetching, the photo carousel, and the details table.
  - `FlightCard.tsx`: works out the leg, plan, progress and times; draws the route on the map; renders.
  - `usePlayback.ts` (232 lines): the store, loading tracks in chunks, and the animation loop.
  - `useCat021.ts` (230 lines): the store and the WebSocket connection and its messages.
- **Dead code.** `SVG_CACHE` in `contants.ts` is not used.

## Goals

- Code grouped by feature, so one subject is in one folder.
- Pure logic (no React, zustand, axios or Cesium) separated from state, data access and views, so it can be reused and tested.
- Every HTTP call in one `api.ts` per feature, on one shared client.
- Each file does one job; the four files above are split.
- The rules are enforced by ESLint, so the structure stays clean.
- `CLAUDE.md` describes the new structure.

## Non-goals

- No visible change and no change of behaviour. The UI revamp is a later project.
- No backend change. The JSON contract stays as it is.
- No new runtime dependency.
- No rewrite of working logic: code is moved and split, not redesigned.

## Anti-goals

These would make it a failure even if it works:

- One feature spread over four folders (the layered approach this replaces).
- Interfaces or "ports" with a single implementation.
- A slower map: the aircraft animation and layer code are hot paths and must not gain work per frame.

## Approaches

- **A. By feature (chosen).** `features/<name>/` with `api.ts`, `model/`, store, `map/`, `hooks/`, `components/`, plus `shared/` and `app/`. A reader finds a subject in one place. Many files move.
- **B. Classic layers** (`domain/`, `application/`, `infrastructure/`, `presentation/`). Closest to the textbook, but splits each feature over four folders and needs interfaces between layers. Rejected: more ceremony than value for a React app this size.
- **C. Minimal.** Split the large files and centralise API calls, keep the folders. Cheapest, but leaves the confusion between `hooks/`, `services/` and `utils/`. Rejected.

The owner chose A.

## Structure

```
src/
  main.tsx
  index.css
  app/                  composition: knows every feature
    App.tsx
    MapView.tsx         was lib/map/Map.tsx: adds the layers, handles clicks
    panels/             Panel.tsx, usePanel.ts, panels.ts (was PANEL_LIST)
  features/
    traffic/            live aircraft on the map
    flight/             the selected aircraft: sheet, photos, plan, route, path
    airport/            airports, balloon, board, weather
    playback/           replay of stored tracks
    search/
    filter/
    layers/
  shared/
    api/                http.ts (axios), websocket.ts
    map/                useMap.ts, view.ts (camera)
    lib/                geo.ts (with lerp and interpolateLatLng from helper.ts), labels.ts, cn.ts
    ui/                 shadcn components
```

Inside a feature, a folder exists only when it has files:

| Part | Holds | May import |
|---|---|---|
| `model/` | types and pure functions | other `model/` code and `shared/lib` only |
| `api.ts` | HTTP calls, returns typed data | `shared/api`, own `model/` types |
| `store.ts` or `store/` | zustand state and actions | own `api.ts` and `model/`, other features' public API |
| `map/` | Cesium layers | Cesium, `shared/map`, own `model/` |
| `hooks/` | React hooks that combine the above | anything in the feature |
| `components/` | views | anything in the feature, `shared/ui` |
| `index.ts` | the feature's public API | its own files |

## Where each file goes

**traffic**
- `model/cat021.ts`: the `Cat021` and `Cat021Message` types, from `useCat021.ts`.
- `model/interpolator.ts`: was `hooks/aircraftInterpolator.ts`.
- `model/icons.ts`, `model/rotors.ts`, `model/similarIcons.ts`, `model/emergency.ts`.
- `store.ts`: was `services/useCat021.ts`, without the socket.
- `socket.ts`: the WebSocket connection and message handling, split from `useCat021.ts`; uses `shared/api/websocket.ts`.
- `bbox.ts`: was `hooks/useBBox.ts`.
- `map/aircraftLayer.ts`.
- `components/EmergencyAlert.tsx`.

**flight**
- `model/`: `flightPhase.ts`, `flightProgress.ts`, `flightTimes.ts`, `flightRoute.ts`, `aftn.ts` (the `AftnResponse` and `JetPhotoImage` types, from `usePlaneSheet.ts`), `waypoint.ts` (the type).
- `api.ts`: jet photos, AFTN, usual route, `/tracks`, waypoints.
- `store/selection.ts` (was `hooks/useClickedPlane.ts`), `store/sheet.ts` (was `hooks/usePlaneSheet.ts`, without fetching), `store/path.ts` (was `services/flightPath.ts`), `store/waypoints.ts` (was `hooks/useWaypoint.ts`).
- `selectPlane.ts`: was `services/selectPlane.ts`.
- `map/pathLayer.ts`, `map/routeLayer.ts`.
- `hooks/usePlanePhotos.ts` and `hooks/useFlightPlan.ts`: the two fetching effects from `PlaneSheet`.
- `hooks/useFlightRoute.ts`: the leg, plan, progress, times and route drawing from `FlightCard`.
- `components/`: `PlaneSheet.tsx` (layout only), `PhotoCarousel.tsx` (with `Photo`), `PlaneDetails.tsx` (the table), `FlightCard.tsx` (view only), `FlightCardSkeleton.tsx`, `ButtonLocate.tsx`.

**airport**
- `model/airportTraffic.ts`, `model/metar.ts`.
- `api.ts`: `/airports`, the world airports file, `/routes`, `/metar`.
- `store/airports.ts` (was `services/useAirport.ts`), `store/routes.ts` (was `services/useRoutes.ts`).
- `map/airportLayer.ts`.
- `components/`: `AirportBalloon.tsx`, `AirportCard.tsx` (was `LabelAirport.tsx`), `AirportBoard.tsx`, `AirportWeather.tsx`.

**playback**
- `model/playback.ts`.
- `api.ts`: `/playback` and `/flights`.
- `store.ts`: state and actions.
- `loader.ts`: loading and prefetching chunks, split from `usePlayback.ts`.
- `clock.ts`: the tick loop, split from `usePlayback.ts`.
- `components/PlaybackPanel.tsx`.

**search:** `components/Search.tsx`.

**filter:** `model/planeFilter.ts`, `store.ts` (was `hooks/useFilter.ts`), `components/FilterPanel.tsx`.

**layers:** `components/LayerControls.tsx`.

**shared:** as in the tree above. `utils/axiosApi.ts` becomes `shared/api/http.ts`, `utils/websocket_client.ts` becomes `shared/api/websocket.ts`, and `lib/utils.ts` becomes `shared/lib/cn.ts`.

`SVG_CACHE` is deleted. `contants.ts` disappears: `PANEL_LIST` moves to `app/panels/panels.ts`.

## Rules, enforced by ESLint

`no-restricted-imports` in `eslint.config.js`:

1. Outside a feature, import it only through its `index.ts` (`@/features/airport`, not `@/features/airport/store/routes`).
2. `shared/` imports nothing from `features/` or `app/`.
3. `features/*/model/**` imports no `react`, `zustand`, `axios` or `@cesium/*`.

Features may use each other through their public API; today `airport` uses `traffic` and `flight`, and `flight` uses `airport`. The rules allow that, and `index.ts` makes it visible.

## Constraints

- Move files with `git mv` so history follows them.
- Keep the `@/` alias. Update `components.json` so `shadcn add` writes to `shared/ui`.
- Commit the current, uncommitted work (airport board, weather, skeletons, airport icon) before the refactor starts, so the refactor's diff only shows the refactor.
- Work in steps that each pass `tsc -b`, `eslint` and `bun test`, one commit per step, on a new branch from `feat/search-filter-follow`.
- Keep line endings as they are.

## Done when

- `tsc -b`, `eslint .` and all 43 tests pass, and the ESLint rules above are on.
- A browser check matches today: live aircraft, the plane sheet with photos and route, the airport balloon with board and weather, search, filter, layers and playback.
- No file in `src/` other than `shared/ui` and `icons.ts` is longer than about 200 lines.
- `CLAUDE.md` describes the new structure and its rules.

## Left to the builder

- The order of the steps.
- Exact file names inside a feature where this document does not give one.
- Whether `tests/` mirrors the new folders or stays flat with updated imports. Proposal: stay flat, because the test names already say what they test.
- Whether `aircraftLayer.ts` (313 lines) splits its style and rotor drawing into a second file.
