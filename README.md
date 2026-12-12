# navlog

[![CI](https://github.com/elKei24/navlog/actions/workflows/ci.yml/badge.svg)](https://github.com/elKei24/navlog/actions/workflows/ci.yml)
[![Deploy site](https://github.com/elKei24/navlog/actions/workflows/pages.yml/badge.svg)](https://github.com/elKei24/navlog/actions/workflows/pages.yml)
[![Renovate](https://github.com/elKei24/navlog/actions/workflows/renovate.yml/badge.svg)](https://github.com/elKei24/navlog/actions/workflows/renovate.yml)

**Open the app: https://elkei24.github.io/navlog/**

A VFR navigation log that runs entirely in the browser. Place the waypoints on a map or edit them in the table, enter the weather you know, and print the finished log as a PDF in the layout of the classic paper form.

## What it does

- **Map**: click to add a waypoint after the selected one, click on a leg to insert one, drag markers to move them. A new waypoint is named after the nearest aerodrome (ICAO code), village or town, lake or peak in the loaded map tiles; a name you have not edited follows the marker when it is dragged. The selected waypoint is edited in a card over the map (name, note, altitude, position, order). Satellite imagery (Esri World Imagery) with the place names of the [OpenFreeMap](https://openfreemap.org) vector map on top by default; a street map and [OpenTopoMap](https://opentopomap.org) can be chosen instead, and the labels can be switched off.
- **Table**: the same waypoints as rows, with the derived legs in between. Course and distance come from the positions, everything else from the aircraft and the weather.
- **Aircraft**: cruise and climb CAS, rate of climb, fuel flow and the compass deviation card, kept per aircraft.
- **Weather**: wind, temperature and QNH can be entered at any waypoint, each value on its own. Legs without an entry get interpolated values (wind as a vector, temperature reduced to sea level with the ISA lapse rate and brought back to the leg altitude); beyond the first and last entry the nearest value is used. Interpolated values are shown in italics.
- **Flight & fuel**: pilot, date, alternate, notes, frequencies, field elevations, the fuel plan (taxi, trip, contingency = max(5 min, 5 %), alternate, final reserve, additional distance, required, on board, margin).
- **Print**: a print view in A4 landscape that the browser saves as PDF.
- **Phone**: on small screens the map, the navlog table and the flight panel are separate views with a bottom navigation; the table keeps the check point column in view while scrolling sideways.
- **Data**: everything is stored in the browser (localStorage). Export a single navlog (with its aircraft), a single aircraft or everything as JSON, and import such files on another device.

## How the numbers are derived

| Value | Source |
| --- | --- |
| TC, distance | Rhumb line between the waypoints: a constant true course, the straight line drawn on the map (on VFR leg lengths it is within a few metres of the great circle) |
| Altitude | Entered per waypoint; a waypoint without an altitude keeps the altitude of the previous one (shown in italics, and it follows when that one changes). A leg runs from the altitude of its first to that of its second waypoint |
| CAS | Cruise CAS, or a distance-weighted mix of climb and cruise CAS on climbing legs (climb distance from the rate of climb and the climb CAS); can be overridden per leg |
| TAS | CAS / √σ with the density ratio σ from the pressure altitude (leg mean altitude corrected for QNH) and the OAT |
| WCA, TH, GS | Wind triangle with the interpolated wind at the middle of the leg |
| Variation | World Magnetic Model (WMM 2025, via [geomagnetism](https://github.com/naturalatlas/geomagnetism)) at the middle of the leg for the flight date; can be overridden per leg. Shown as −E / +W like on the form |
| Deviation | Interpolated from the aircraft's deviation card |
| ETE, fuel | Distance / GS, time × fuel flow |

## Layout

- `src/nav/`: the pure navigation math (geometry, airspeeds, wind triangle, compass deviation, magnetic variation, weather interpolation), with tests.
- `src/model/`: data types, leg computation, localStorage store, waypoint helpers, export/import.
- `src/components/`: map, table, flight panel, aircraft dialog, data dialog, print sheet.
- `.github/workflows/ci.yml`: typecheck, tests and build on each pull request. The PR title must follow [Conventional Commits](https://www.conventionalcommits.org/), for example `feat: add filter`.
- `.github/workflows/pages.yml`: builds and deploys to GitHub Pages on each push to `main`.
- `.github/workflows/renovate.yml`: daily dependency updates.

## Run locally

Needs a current Node.js LTS.

```sh
npm ci
npm run dev        # http://localhost:5173/navlog/
npm run check      # typecheck, tests, build
```

## Deploy

GitHub Pages is set to "GitHub Actions" as the source. The `pages.yml` workflow deploys on each push to `main`.

## Dependency updates

`.github/workflows/renovate.yml` runs a self-hosted Renovate each day. It needs the repository secret `RENOVATE_TOKEN`: a personal access token with `repo` and `workflow` scope, so that Renovate can also update the files in `.github/workflows`. Minor and patch updates and lock file maintenance merge automatically after the CI workflow passes. Renovate waits 3 days after a release before it opens a PR and opens all PRs at once.
