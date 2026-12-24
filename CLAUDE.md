# Air Trail frontend

Live aircraft map of Indonesia on a 3D globe. Tracks arrive over WebSocket from the Go backend; airports, flight plans and photos come over REST.

The backend is a separate repo, `../../Golang/air-trail-backend`, with its own CLAUDE.md covering endpoints and the WebSocket contract.

## Stack

React 19, TypeScript 5.8, Vite 8, CesiumJS (`@cesium/engine` and `@cesium/core`, 3D globe), Zustand 5, Tailwind CSS 4, shadcn/ui on Radix, axios. Package manager: Bun.

## Commands

```bash
bun install
bun run dev      # Vite on port 5173, exposed on the network
bun run lint
bun run build    # tsc -b && vite build
```

- Tests: `bun test` (the interpolator, altitude colours, icon mapping, flight phase, progress and times, search and filter, alerts, playback links, maneuvers, weather warnings, statistics dates, close aircraft, stream status, measuring, aircraft nearby, path and its gaps, path files, in `tests/`). Tested code must not import the map, which needs a browser; that is why pure logic lives in each feature's `model/`, and tests import those files directly.
- Type-check without building: `bunx tsc -p tsconfig.app.json --noEmit` (passes). Use `bunx`, not `npx`, which resolves the wrong `tsc` here.
- Lint has no errors and no warnings.
- `vite.config.ts` puts Cesium and the other libraries in chunks of their own, so browsers keep them cached when only the app changes, and copies Cesium's workers and textures to `/cesium/`.
- Cesium is free (Apache 2.0). The app uses no Cesium ion service or token: keep setting `baseLayer`, because Cesium's default imagery needs one.

## Layout

Code is grouped by feature. `@/` maps to `src/`.

| Path | Role |
|---|---|
| `src/app/` | `App.tsx` lays out the UI and connects the stream; `MapView.tsx` (clicks and hover); `sync.ts` (keeps the selected plane's data fresh); `dock/` (the bottom dock: live count, Filter, Layers, Playback, Alerts and About, opening a popover on desktop and a bottom sheet on phones); `About.tsx` |
| `src/features/traffic/` | Live aircraft: `socket.ts` (WebSocket), `store.ts` (`useCat021`), `map/aircraftLayer.ts`, `EmergencyAlert`; `model/` has `Cat021`, the interpolator, icons, rotors, airliner lengths, emergency squawks, maneuvers, close pairs and stream status |
| `src/features/flight/` | The selected aircraft: `store/` (selection, sheet, path, waypoints), `selectPlane`, `api.ts`, `hooks/` (photos, flight plan, route), `PlaneSheet` and its parts, `map/` (path and route lines); `model/` has phase, progress, times, route and the AFTN types |
| `src/features/airport/` | Airports: `store/` (airports, usual routes), `api.ts`, `map/airportLayer.ts`, the balloon (`AirportCard`, `AirportBoard`, `AirportStatistics`, `AirportWeather`); `model/` has the board rules and METAR words |
| `src/features/playback/` | `store.ts` (state and actions), `loader.ts` (chunks), `clock.ts` (frames), `api.ts`, `PlaybackPanel` (choose what to play), `PlaybackBar` (replaces the dock while playing) |
| `src/features/alerts/` | Alerts about watched aircraft: `store.ts` (the list, `checkAlerts`), `notify.ts` (system notifications), panel, banner and `WatchButton`; `model/alerts.ts` decides what is news |
| `src/features/weather/` | Weather warnings (SIGMET): `map/sigmetLayer.ts` (loads and draws them), `store.ts` (what is shown), `SigmetCard`; `model/sigmet.ts` puts them in words |
| `src/features/measure/` | Measuring between two points: `store.ts`, `map/measureLayer.ts`, `MeasureButton`; `model/measure.ts` puts the result in words |
| `src/features/nearby/` | The aircraft around the visitor: `store.ts` (asks the browser for the position), `map/youLayer.ts` (the visitor's dot), `NearbyButton` and `NearbyPanel` (a panel of the dock, without a button in it); `model/nearby.ts` chooses and describes them |
| `src/features/search/`, `filter/`, `layers/` | `Search`; `FilterPanel`, `useFilter` and `model/planeFilter.ts` (search and filter rules); `LayerControls` (layers and the base map) |
| `src/shared/` | No feature knowledge: `api/` (axios `http`, `websocket`), `map/` (`useMap`, `view.ts` camera, `baseMaps.ts`), `lib/` (`geo`, `labels`, `cn`, `copyLink`, `dock.ts` which panel of the dock is open, `i18n.ts` and `indonesian.ts` the texts in two languages, `useMediaQuery`), `ui/` (shadcn) |

A feature has the parts it needs: `model/` (pure logic and types, no React, Zustand, axios or Cesium), `api.ts` (its backend calls), stores, `map/` (Cesium layers), `hooks/`, `components/`, and `index.ts`, its public API.

Rules, enforced by ESLint in `eslint.config.js`:
1. Outside a feature, import it through its `index.ts` (`@/features/airport`). Its `model/` files are the exception and are imported directly, because going through the index would load stores and Cesium, and cause import cycles.
2. `shared/` imports nothing from `features/` or `app/`.
3. `model/` imports no React, Zustand, axios or Cesium.

Features may use each other's index; traffic and flight import each other. Keep top-level statements from touching another feature's exports, or a load-order crash ("Cannot access X before initialization") follows. Type-only imports must use `import type`, because `verbatimModuleSyntax` keeps `import { type X }` at runtime.

`traffic/map/aircraftLayer.ts` and `traffic/model/interpolator.ts` are over 300 lines. They are left whole, because splitting them would change tuned frame and animation code.

## Aircraft flow

1. `connectTraffic()` (`traffic/socket.ts`) opens `/ws/cat021-track` and reconnects every 5 s.
2. Each message is an array with all live aircraft (a single object also works). `updateAircrafts` applies it in one store update, by `icaoAddress` as `{ current, cache }`, where `cache` is the previous position, and ignores older timestamps. `{ delete: true }` removes an aircraft.
3. `Cat021Interpolator` predicts every aircraft's position 30 times a second (every update redraws the whole map) from its last reported speed, heading, turn rate and climb rate (upstream sends neither rate, so they come from the last two reports), and writes to `aircraftLayer`. When a new report differs from what is drawn, the difference fades out instead of jumping: over 15 s for the position, 3 s for the heading, and at most about 80 m/s (`MAX_SLIDE`), because another source can place an aircraft a kilometre away, and so can the first report after a silence: KAL643 was drawn 1.4 km off when all streams paused for 16 s while it turned (2026-12-24). At 40 m/s that took 35 s to come within 200 m, at 80 18 s. More than 2 km off (`maxPositionJump`), it jumps there at once: that is nearly always a lost aircraft that turned while no sensor saw it, about two a minute, and gliding took CEB803 3 minutes (2026-12-24). Aircraft that only radar sees (Cat048) are drawn 8 s late (`DRAW_DELAY`), along positions that are already known, like ground traffic: radar shows a turn some seconds after it began, so a prediction flew past it. That put them 54 m beside the way they flew in turns instead of 165 (median; p90 131 instead of 448, 2026-12-24), but about a kilometre behind. When radar takes over from ADS-B or ends, the delay grows or shrinks by 0.3 s a second, and `trailFor` moves the known positions to where the new source sees the aircraft. ADS-B positions are up to 100 m too far ahead or behind (p90, 2026-12-24), so a faster correction makes aircraft speed up and slow down. A new correction goes on at the speed of the one before (`drift`); starting from a standstill, aircraft surge with every report. It relies on `positionAgeMs` from the backend. It is the only animator. An aircraft is removed after 30 s without updates, or once its position is 2 minutes old; below 3,000 ft already at 20 s, because then it landed (same limits as `maxAge` in the backend). Above 10,000 ft and faster than 100 kt it stays longer: no sensor sees it, but it still flies. It flies straight on for 10 minutes, and then turns to the `destination` from the backend, for up to 30 minutes in all; the backend stops sending it when it should have arrived. Without a destination it is gone after 10 minutes. With `circling` it waits where it is 30 s after its last report. Two minutes after its last position it counts as lost (`getLostTime` in `model/estimate.ts`): the icon is faded, and `PlaneSheet` says "Estimated" and since when. `onGround` tracks, from Soekarno-Hatta's ground radar, also stay 2 minutes.
4. `aircraftLayer` draws the icon from `VITE_API_URL/aircraft/{icon}.svg`. `getIcons` maps the type code: first its own cases, then `similarIcons.ts`, then A320. An unknown type also shows as A320; fix that in the backend's `aircrafts_data`. Before each render, `aircraftLayer.arrange` hides callsigns that would cover a nearer one (`withoutOverlap` in `shared/lib/labels.ts`), and below about 300 km camera height shrinks and fades aircraft from five times the camera height, for tilted views. So a label's `show` is set there, not in `put`.
5. `selectPlane` selects an aircraft, from a map click, `Search` or a link: it sets `useClickedPlane`, pans the map and opens `PlaneSheet`, which loads photos and AFTN data. `FlightCard` in it looks like Flightradar24: route, times, progress and flight plan. Without AFTN data it shows the callsign's usual route (`GET /:callsign/route`), but only the part that fits the position and the direction of the last 100 km (`findLeg`, `getCourse`; the heading says nothing in a holding). A plan that departs more than an hour from now is of the callsign's next flight and is ignored for a flying aircraft (`isNextFlight`): QFA1 to Singapore got the plan to London (2026-12-24). The flight phase (take-off, cruise, landing) comes from the altitudes in the flight path (`flight/model/flightPhase.ts`), because upstream sends no vertical speed; "On ground" is only known at Soekarno-Hatta. Progress and arrival estimate use distances (`flight/model/flightProgress.ts`, `flightTimes.ts`), because upstream's `etaProgress` is often 0 or wrong. `public/assets/data/airports.json` has the position, IATA code, city and time zone of airports worldwide, made from VRS standing data (CC0), time zones of mwgg/Airports (MIT) and our own `/airports`.
6. `flight/store/path.ts` draws the path of the clicked aircraft only: history from `GET /tracks?icao=`, then live reports that carry `pathTimeMs`, each put where the aircraft is drawn, also in altitude (`getPosition`), because the reported position can be km aside and the path would bend to it. Cat062 reports keep their own position, because a braking aircraft is drawn too far along the runway. So do Cat048 reports: near Singapore the drawn position was 200 m beside the smooth course and the reported one 30 m (median, 2026-12-24, before they were drawn late). A radar path is loaded again every 30 s (`RADAR_RELOAD`), because the backend smooths its points after a minute. After 2 minutes of silence on the ground the path is loaded again, because the backend then knows how the aircraft left its gate. `curveAfter` (`model/path.ts`) rounds the corners between the points; the line still goes through every point. `pathLayer.moveTail` draws the last piece, from the newest path point to the moving aircraft. Points still ahead of the drawn aircraft wait (`countPassed`), and an eye offset keeps the selected icon above the line. Colours follow the altitude like Flightradar24 (`altitudeColor` in `geo.ts`). Between points more than 2 minutes apart no sensor saw the aircraft (`isGap`): that piece is a thin dark straight line, and so is the last piece to a lost aircraft. The backend fills some turns of up to 4 minutes with estimated points, which look like others.

## Stream status

`useStreamStatus` (`traffic/model/streamStatus.ts`) tells whether the map is live: "lost" after 10 s without a message (one comes at least every 5 s), "delayed" when messages come but no ADS-B position is newer than 30 s, because then the backend gets nothing from upstream. It looks every second, because a dead connection can stay open without an event. The dock shows it in place of "Live", and `EmergencyAlert` at the top of the map. In playback there is no stream, so nothing is shown.

## Ground traffic

`vehicle` tracks are airport vehicles. They go through the same flow as aircraft, but `aircraftLayer.ts` draws them in `vehicleLayer`, in cyan with `vehicle.svg`. `onGround` tracks only show when the camera is within 60 km, unless selected.

`mode3A` is the squawk, and many reports leave it out, so `updateAircrafts` keeps the last one. 7500, 7600 and 7700 (`traffic/model/emergency.ts`) draw the aircraft orange with the squawk in its label, keep it visible through any filter, and list it in `EmergencyAlert` at the top of the map.

`FlightCard` draws the flight plan's route as a dashed line (`routeLayer`): the departure, the route's waypoints and coordinates that `/waypoints` knows (`flight/model/flightRoute.ts`), and the destination. `/waypoints` is really a list of airway pieces, two points each, without the airways' names; `indexAirways` joins them, so an airway in the plan becomes the points along the shortest airway between its two ends. Procedures and unknown points are skipped, so the line goes straight past foreign waypoints. Each point has its name from the plan and a chart symbol by type (`src/assets/icons/`: waypoint, VOR/DME, NDB); the airports at the ends have a dot and their ICAO code. A click on a leg opens `RouteLegCard`: the airway in the plan, ends, distance, true course, planned level and speed. The data has no minimum or maximum altitudes.

## Airport board

Clicking an airport shows `AirportBoard` in its balloon: the aircraft on the map flying there and from there. Upstream sends no flight plan airports (`fpDep` and `fpDest` are always empty), and AFTN has only a third of the callsigns, one request each, so the board uses the callsigns' usual routes (`GET /routes`, cached in `useRoutes`) and `findLeg` (`airport/model/airportTraffic.ts`). Flying aircraft come first: arrivals by expected landing, departures by distance. Above the board, `AirportWeather` shows the airport's METAR from `GET /metar` (`airport/model/metar.ts` puts it in words).

The board's Statistics tab (`AirportStatistics`) shows `GET /airport_stats`: landings and take-offs per hour, runways, taxi times and go-arounds of the last 24 hours, or of a chosen day (`from`, midnight in the airport's time zone). Hours in which the backend did not run show as empty. A click on a go-around plays it back (`replay` in `playback/replay.ts`), from 3 minutes before its lowest point to 5 after, and `MapView` closes the balloon and shows the airport from 50 km up.

## Close aircraft

The backend marks aircraft that are within 3 NM and 700 ft of each other, or will be within two minutes, above 10,000 ft (`near`). `findPairs` (`traffic/model/proximity.ts`) gives each pair once. `nearLayer` draws a line between the two with their distance now, `EmergencyAlert` names them at the top, and "Happening now" lists them; marked aircraft stay visible through any filter. The banner leaves out the distance, because a changing `role="alert"` is read aloud again. Keep the wording neutral ("getting close"): positions can be off, and controllers may have allowed it. Playback has no marks.

## Weather warnings

"Weather warnings" in Layers (off at first) draws the areas of `GET /sigmets`: volcanic ash, thunderstorms, turbulence, icing and others. `sigmetLayer` loads them when it is switched on and every 5 minutes after that. When that fails, warnings stay until they end and Layers says "Not available". Playback hides the layer (`setLive`, from `app/sync.ts`), because only today's warnings are known. A click shows `SigmetCard`, but an aircraft, airport or route leg under the area goes first (`pick` in `MapView`). Its colours (storms, ash, other) were chosen with a colour-blindness check; the label names the hazard.

## Maneuvers and 3D aircraft

The backend marks aircraft that fly laps or broke off an approach (`maneuver`). `getManeuver` puts it in words, behind the callsign on the map and in place of the phase in `PlaneSheet`. Playback has no marks.

Within 10 km of the camera, `aircraftLayer.arrange` draws airliners as 3D models (`map/aircraftModels.ts`) instead of icons, at their real size but at least 34 pixels. Only types in `model/airliners.ts` get one: two engines under the wing. Turboprops, four-engine aircraft and helicopters keep their icon. `scripts/makeAirplane.ts` makes the model (`bun scripts/makeAirplane.ts`), with the light baked into its colours, because Cesium's sun would leave it black at night. `billboard.show` is false under a model, so use `visible` to know whether an aircraft is shown.

## Playback

The Playback panel replays `track_points` between two times, and stops at the second (`GET /playback?from=&to=&icao=`, at most 15 minutes per request). "Flight number" finds a callsign's flights of the last 7 days (`GET /flights`); choosing one plays back only that aircraft over the flight's times, and an empty field plays back all aircraft. The "Playback" button in `PlaneSheet` (`pickFlight`) fills in and searches the callsign, and chooses that aircraft's newest flight. `usePlayback` also filters by `icao` itself, because an older backend ignores it. `usePlayback` disconnects the live stream; `loader.ts` loads 10-minute chunks ahead of the clock, and `clock.ts` draws every aircraft each frame with `positionAt` (`playback/model/playback.ts`), which interpolates between the stored points and hides an aircraft after a gap of more than 2 minutes. Once a second it fills `useCat021.aircrafts`, so search, filter, the sheet and map clicks work as live, and gives the flight path the selected aircraft's points up to the clock (`setPlaybackPath`; `/tracks` is not loaded meanwhile). Its `asterixType` is `History`. The slider seeks (`seek`): inside the loaded chunks it only moves the clock; outside them it loads again from there, 300 ms after the slider stops. "Back to live" reconnects. The sheet computes progress, arrival and phase at the playback clock (`timeOf` in `flight/model/flightTimes.ts`), but its flight plan is today's. That button and Share are hidden during playback, where the panel chooses. `FlightHistory`, in the sheet's Aircraft tab, lists every stored flight of the aircraft (`GET /flights?icao=`); a click fills in the panel.

The link button in `PlaybackBar` copies a link to the moment on screen: `?from=&to=&at=&icao=` (unix ms, `model/playbackLink.ts`) next to `flight`, which selects the aircraft once it is there. `App` opens such a link instead of the live stream, and removes it from the address bar.

## Alerts

`app/sync.ts` passes every batch of live reports to `checkAlerts`. A watched callsign, registration or ICAO address gives an alert when it appears after at least 30 minutes away, comes down from 12,000 to below 10,000 ft, starts an emergency squawk, holds, goes around or gets close to another aircraft. A maneuver whose mark comes back within 10 minutes is the same one. The first look at an aircraft only sets its state, so reloading the page is silent. It uses the reports' `updateTimestamp`, because a hidden tab runs no animation frames and so removes no aircraft. The list is in `localStorage` (`air-trail.alerts`). Alerts need an open tab: there is no service worker or push. Chrome on Android refuses notifications from a page, so there only the banner shows.

The panel starts with "Happening now" (`HappeningNow`, `model/happening.ts`): every live aircraft in an emergency, close to another one, going around or holding, watched or not.

Ground animation is on since 2026-12-24 (`animateGround: true` in `traffic/store.ts`). With `false`, `onGround` tracks jump to each new position, without delay.

On the ground, prediction looks wrong: things stop and turn, positions jump by 11 to 24 m, and the radar's heading is useless at low speed. So the interpolator draws slow ground radar tracks 8 s late (`DRAW_DELAY`), along positions it already knows, and takes the heading from that movement. Below 3 kt it takes the backend's heading, because the jitter of a standing aircraft looks like movement. The delay grows while landing, and disappears during the takeoff run, by 0.3 s a second (`DELAY_RATE`). On the runway a correction starts at the aircraft's whole speed, so it brakes evenly when the ground radar takes over. It still slows down too much for a while, because it was drawn too far while ADS-B was silent. `getDelay` keeps the flight path from running ahead of the aircraft. The delay needs the backend's one-second ground batches. An aircraft that is pushed back therefore shows its nose in the direction it moves.

## Search, filter, follow and links

- `Search` matches callsign, registration and type of live aircraft. `?flight=GIA564` (callsign, registration or ICAO address) fills the search box and selects the aircraft once it is live. `selectPlane.ts` keeps the address bar in sync with the selection.
- `FilterPanel` writes to `useFilter`; `aircraftLayer.put` applies it. The selected aircraft always stays visible. Airline means the first three letters of a callsign like GIA564. A new helicopter icon must also go in `rotors.ts`, which the filter uses too.
- Helicopters are two billboards: the body from `public/assets/icons/helicopters/` (the backend's icon without blades, centred on the rotor) and a rotor that `aircraftLayer` draws and spins, except on the ground. The H47 has two rotors and keeps its still icon.
- `following` in `useClickedPlane` ties the camera to the selected aircraft (`follow` in `view.ts`). Dragging then turns around the aircraft. Call `setFollowing(false)` before moving the camera elsewhere.

## Measuring and path files

`MeasureButton` switches measuring on. `MapView` then gives clicks to `useMeasure` instead of selecting: an aircraft or airport counts as itself, because the ground behind a flying aircraft can be far away. The flying time uses the speed of the aircraft measured from, else 450 kt.

`PathDownload` in `PlaneSheet` saves the path on the map as KML or CSV (`flight/model/pathExport.ts`): the points as stored, without the rounded corners. Altitudes are pressure altitudes, so near the ground they can be some hundred feet off.

## Near me, sharing and installing

- "Aircraft near me" lists the 10 nearest flying aircraft within 100 km, with distance and compass direction. Never send the visitor's position to the backend: the panel promises that. OpenStreetMap does see which map tiles are loaded around it.
- `ShareButton` in `PlaneSheet` shares the address bar's link: the share menu on touch screens, else the clipboard.
- `public/manifest.webmanifest` lets phones install the app. There is no service worker: browsers no longer need one to install, and a cached map would show old aircraft. `icon-192.png` and `icon-512.png` are `logo.svg` on white, small enough for Android's round mask.
- Location, share menu, clipboard and installing only work on https or localhost, not on the network address of `bun run dev`.

## Working with the map

- Layers are module-level singletons (`aircraftLayer`, `airportLayer`, `pathLayer`), not React components. Each lists its Cesium collections in `primitives`, which `app/MapView.tsx` adds to the scene. Outside components, read stores with `useX.getState()`.
- The map only draws when asked (`requestRenderMode`). Call `requestRender()` from `shared/map/useMap.ts` after changing anything.
- `scene.pick(...).id` tells what was clicked: a string is an aircraft's `icaoAddress`, an object is a `RouteLeg` when it has `from`, a `Sigmet` when it has `areas`, else an `Airport`. `MapBalloon` (`shared/map/`) shows a card at a position. A new clickable layer needs its own kind of id.
- The selected aircraft is `useClickedPlane`; the map has no selection of its own.
- Import maths and colour classes (`Cartesian3`, `Color`, `Rectangle`) from `@cesium/core`, the rest from `@cesium/engine`.
- Cesium takes longitude before latitude, and altitude in metres; convert with `flightLevelToMeters`.
- Map tiles come from openstreetmap.org. Its attribution must stay visible, and its policy does not allow heavy use.

## Unused code

The look is a light "day chart" (`docs/superpowers/specs/2026-12-10-ui-revamp-design.md`): colour tokens (`sea`, `land`, `line`, `ink`, `signal`, `emergency`, `vehicle`) are in `src/index.css`, and the map layers repeat them as Cesium colours. IBM Plex Sans for text, IBM Plex Mono for callsigns, codes and numbers. The default base map is OpenStreetMap toned down with `ImageryLayer` settings; CARTO's light map needs an API key. The choice is kept in `localStorage` (`air-trail.baseMap`).

`useWaypoint` (`flight/store/waypoints.ts`) fetches `/waypoints` for the route line, but nothing draws the waypoints themselves.

## Known problems

- The frontend sends no bounding box, and the backend does not filter by one.

## Configuration

`.env` **is tracked by git**, and `VITE_*` values end up in the public bundle, so never put secrets there.
- `VITE_API_URL`: backend base URL with scheme.
- `VITE_APP_DOMAIN`: backend host (and port) without scheme, for the WebSocket. `wss` is used when `VITE_API_URL` is https.

## Languages

The app is in Indonesian and English: the visitor's choice in About (`localStorage`), or else the browser's language. Changing it loads the page again, so `t()` also works in constants and in `model/`.

- Write every text that visitors see as `t('No limit')` or `t('{count} now', { count })` from `@/shared/lib/i18n`, and add its Indonesian to `indonesian.ts`. Without that the type check fails; a test finds translations that nothing uses. The key is the English text, so changing a text changes both files.
- Never build a sentence from pieces: the word order differs ("light rain" is "hujan ringan").
- Dates, times and numbers go through `formatTime` and `formatNumber`, not `toLocaleString`.
- `FlightPhase` stays English in the code, because it is also a key; it is translated where it is shown.
- Check a new text at phone width in Indonesian, which is often longer.

## Conventions

- Commits: `feat(scope): message`, `fix(scope): message`.
- Single quotes, semicolons, 2-space indent, default exports for components and stores.
- Response interfaces live in their feature's `model/` and mirror the Go structs' JSON tags; the requests are in its `api.ts`.
