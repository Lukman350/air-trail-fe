# UI/UX revamp: design

Date: 2026-12-10. Builds on the feature folders of `refactor/feature-folders` (PR #4).

## Why

Air Trail is a live flight map over Indonesia and a public portfolio piece. A visitor should, within the first 10 seconds, see the map with live aircraft and find it modern. Today the controls sit in scattered corners, the look is the default shadcn kit on busy OpenStreetMap tiles, and the plane sheet is one long scroll.

## Goals

- The page opens straight onto the map with live aircraft. No splash, no intro screen.
- One calm visual style (style B, "day chart"): light, like an aeronautical chart, where the aircraft are the most visible thing on the map.
- All controls in one place (a bottom dock), so the map stays free.
- The selected aircraft's panel leads with its photo, then shows its data in tabs.
- Works on phones as well as desktop.
- A visitor can find out what Air Trail is and who made it, without it getting in the way.

## Non-goals

- No new data or features. Every panel shows what it shows today, restyled and rearranged.
- No dark mode.
- No change to the backend or to the WebSocket contract.
- No change to how tracks are animated, filtered or played back, only to how the controls look.

## Anti-goals

- It must not get slower. The map draws in request-render mode, and the restyle must keep that.
- It must not look like a generic dashboard template: cards everywhere, gradients as decoration.
- The aircraft must not be harder to see than today.

## Decisions made with the user

### Visual style B: day chart

| Token | Value | Use |
|---|---|---|
| sea | `#dfeaf0` | map water, app background |
| land | `#f7f4ec` | map land |
| line | `#c5d3dc` | borders of chips, panels and the dock |
| ink | `#1d3557` | aircraft, text, the "live" badge |
| signal | `#e8590c` | selected aircraft, its path progress, active tab, focus ring |
| surface | `#ffffff` | panels, dock, chips |
| muted | `#6b7f8c` | labels, secondary text |

- Panels and the dock are white, with a 1 px `line` border, radius 6 px (dock and search: fully round), and one soft shadow.
- Callsigns, airport codes and numbers are set in a monospace face, as on a chart.

### Layout 3: bottom dock

```
 desktop                                        phone (< 768 px)
 ┌───────────────[ Search… ]────────────┬──────┐   ┌──[ Search… ]──┐
 │                                      │ plane│   │               │
 │                                      │ panel│   │               │
 │                                      │      │   ├───────────────┤
 │ (Live 286  Filter  Layer  Playback ⓘ)│      │   │ plane panel   │
 └──────────────────────────────────────┴──────┘   │ (bottom sheet)│
                                                   └───────────────┘
```

- Search: top centre, rounded. The existing search behaviour stays.
- Dock: bottom centre of the map area (not under the plane panel), with:
  - a navy "Live 286" badge (the live count);
  - Filter, Layer and Playback;
  - ⓘ (About).
- Plane panel: on the right on desktop. On a phone it is a bottom sheet that covers the dock while open.

### Plane panel: tabs, large photo

```
┌──────────────────────────┐
│ photo (large, carousel)  │  ← same size as today's carousel, about 16:9 of the panel width
│                          │
├──────────────────────────┤
│ GIA408   PK-GFD · B738  ⌖ ✕│  ← callsign, registration, type; locate, close
│ [Penerbangan] Pesawat  Flight plan
│ CGK ━━━━━━━━━──── DPS     │
│ altitude, speed, heading, squawk …
└──────────────────────────┘
```

- Header: the photo carousel at its current size, then callsign (monospace), registration and type, and the locate and close buttons.
- **Penerbangan**:
  - route with progress, and scheduled, actual or estimated times (today's FlightCard);
  - altitude, ground speed, heading, squawk, position;
  - data source, and how long ago it updated.
- **Pesawat**: registration, type, ICAO address, and the photo credits.
- **Flight plan**: today's AFTN view. It is loaded when the tab opens, as today.
- The panel opens on Penerbangan.

### Remaining parts (proposed by me, accepted by the user)

1. **Filter and Layer** open as a small popover just above the dock, so the map stays visible. On a phone they open as a bottom sheet.
2. **Playback** turns the dock into a time bar: play/pause, a time slider, speed, and "Kembali ke live". Leaving playback restores the dock.
3. **About (ⓘ)** opens a short card:
   - what Air Trail is;
   - where the data comes from (ADS-B, radar, Soekarno-Hatta ground radar);
   - who made it, as a GitHub link only (no name or other links, by the user's choice).
4. **Airport balloon** and **emergency alert** are restyled in style B (white, thin border, signal accent). Their content does not change.
5. **Accessibility**:
   - every control works by keyboard;
   - focus is visible, as a signal ring;
   - motion is reduced when `prefers-reduced-motion` is set;
   - text meets WCAG AA contrast on white.

## Approaches considered

For the look, three directions were mocked up:
- A: night radar.
- B: day chart.
- C: satellite.

The user chose B.

For the layout, three layouts:
- 1: corners, as today.
- 2: a top bar.
- 3: a bottom dock.

The user chose 3. My recommendation was 2, for the visible app name. The About button in the dock covers that need.

For the plane panel, three options:
- photo first;
- data first;
- tabs.

The user chose tabs, with the large photo of "photo first".

### Base map: toned-down OSM, plain OSM kept

- Changed during the build: CARTO now answers every request without an API key with an "API KEY REQUIRED" tile. The user chose a toned-down OpenStreetMap instead.
- The Layer popover gets a base map choice:
  - **Light** is the default: today's OSM tiles with Cesium `ImageryLayer` saturation 0.35, brightness 1.05, contrast 0.95 and gamma 1.05.
  - **OpenStreetMap** shows the tiles as they are.
- My call: the choice is remembered in `localStorage`. No layer setting is persisted today; this is the only one that will be.

## My calls (please check)

These were not discussed. Change any of them before the plan.
- **Aircraft colours on the map:**

  | Aircraft | Today | New |
  |---|---|---|
  | Normal | yellow | ink |
  | Selected | red | signal orange |
  | Emergency | orange | red `#d62828`, because orange now means selected |
  | Vehicles | cyan | grey-blue `#5c7c8a` |

  Labels become ink text with a white outline, instead of a black outline.
- **Flight path.** It stays coloured by altitude, because that colour carries information. The palette is darkened enough to read on a light map. The usual route stays the dashed slate line.
- **Typeface.** IBM Plex Sans for text and IBM Plex Mono for codes and numbers, replacing Ubuntu. Plex is technical and legible, and it fits a chart.
- **"Live 286".** The badge shows the live count only. It is hidden during playback, where the time bar shows the replay time.

## Left to the builder

- Exact spacing, sizes and transitions within the tokens above.
- Which shadcn primitives to reuse for popover, tabs and sheet. Add only what is missing (tabs, popover) with the shadcn CLI.
- How the dock knows the plane panel's width on desktop.
- Moving `usePanel` out of `app/` while touching `PlaneSheet`, to fix the deferred feature → app import, if it falls out naturally.

## Checks

- `bunx tsc -b`, `bunx eslint .`, `bun test` and `bun run build` stay green.
- The existing smoke, race, airport-balloon and playback scripts still pass against the test servers.
- Screenshots at 1440×900 and 390×844 are compared with the mockups in `.superpowers/brainstorm/`.
