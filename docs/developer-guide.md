# Developer guide

Navlog is a single-page app without a backend: Vite, React and TypeScript, MapLibre GL JS for the map, and the browser's localStorage for the data. It is built and deployed to GitHub Pages by GitHub Actions. A service worker keeps the built app on the device, so that it works offline and can be installed as an app.

## Contents

- [Running it](#running-it)
- [How the code is organised](#how-the-code-is-organised)
- [Data model and storage](#data-model-and-storage)
- [The computation](#the-computation)
- [The map](#the-map)
- [Help](#help)
- [Dark mode](#dark-mode)
- [Printing](#printing)
- [Phone layout](#phone-layout)
- [Offline and installation](#offline-and-installation)
- [Linting and formatting](#linting-and-formatting)
- [Tests](#tests)
- [Continuous integration, releases and deployment](#continuous-integration-releases-and-deployment)
- [Dependency updates](#dependency-updates)
- [Conventions](#conventions)

## Running it

Needs the Node.js version in `.nvmrc` (`nvm install` picks it up); CI uses the same file.

```sh
npm ci             # also installs the git hooks, see below
npm run dev        # dev server with hot reload at http://localhost:5173/navlog/
npm run typecheck  # tsc --noEmit
npm run lint       # oxlint, and oxfmt --check for the formatting
npm run format     # oxfmt, rewrites the files
npm test           # vitest run
npm run build      # production build into dist/
npm run preview    # serves dist/ at http://localhost:4173/navlog/, with the service worker
npm run check      # typecheck, lint, tests and build in one go; CI runs the same
npm run icons      # renders the app icon to the PNGs in public/, see below
```

The app is served under `/navlog/` (the `base` in `vite.config.ts`) because that is its path on GitHub Pages. The build puts MapLibre, about 1.1 MB minified and most of the bundle, in its own chunk so that its hash only changes when the dependency is bumped and returning users download only the app chunk on a release.

In the dev build the map instance is exposed as `window.__map`, which is handy for debugging and for browser automation.

## How the code is organised

```
index.html              entry page, links to the icon and the web app manifest
public/                 the web app manifest and the icons, copied into the build as they are
src/main.tsx            mounts <App>, registers the service worker
src/App.tsx             top bar, views, dialogs
src/styles.css          the app's styles, including the phone layout
src/pwa.ts              the app's side of offline and installation: registration, updates, the install prompt
src/sw.ts               the service worker, compiled to sw.js by a plugin in vite.config.ts
src/nav/                pure navigation maths, no React, fully tested
src/model/              data types, computation of the legs, storage, export/import
src/components/         the React components
src/print/              the print view and the print layouts
src/ui/                 small shared pieces: input fields, the help popover, icons, a media-query hook, the route, the theme
docs/                   this documentation and the screenshots
examples/               an example flight to import, the one in the screenshots
scripts/                retakes the screenshots, renders the icons
.github/workflows/      CI, release and Pages deployment, Renovate
.releaserc.json         which commits release, and what the release notes list
.oxlintrc.json          linter configuration
.oxfmtrc.json           formatter configuration
lefthook.yml            the pre-commit hook
```

### `src/nav/`

| File | Contents |
| --- | --- |
| `geo.ts` | Lat/lon helpers, haversine distance and initial bearing, interpolation, and the rhumb-line functions (`rhumbLine`, `rhumbMidpoint`) the legs use. |
| `air.ts` | ISA temperature, pressure altitude, density ratio, TAS from CAS, and the wind triangle (`windTriangle` returns WCA, TH and GS). |
| `compass.ts` | The 12 card headings, an identity card, and the interpolated deviation for a magnetic heading. |
| `variation.ts` | Magnetic variation from the World Magnetic Model via the `geomagnetism` package, with the model cached per date. |
| `vertical.ts` | Rate needed for an altitude change within a time, and the time it takes at a rate. |
| `weather.ts` | `weatherAt`: interpolation of wind (as a vector), temperature (reduced to sea level with the ISA lapse rate) and QNH along the route, held constant beyond the ends, with a fallback for values nobody entered. |
| `forecast.ts` | `profileAt`: wind and temperature at an altitude from the levels of a model, interpolated in height, the wind as a vector. `seriesAt`: the values at a time from an hourly series. The clock helpers for the ETD: `parseTime`, `departureMs`, `utcClock`. |

Everything here is a pure function of its arguments and has a `.test.ts` next to it.

### `src/model/`

| File | Contents |
| --- | --- |
| `types.ts` | `Aircraft`, `Waypoint`, `Navlog`, `Database`. Plain JSON-serialisable objects. |
| `factory.ts` | `newAircraft`, `newWaypoint`, `newNavlog` with the defaults, and `newId`. |
| `waypoints.ts` | Pure helpers that return a changed navlog: insert, update, remove, move, reverse. Also `effectiveAltitudes`, which resolves inherited altitudes, and `defaultName` / `DEFAULT_NAME` for "WP n" names. |
| `endpoints.ts` | Fields with a fallback: departure and destination names (the fields when set, else the ends of the route) and the call sign (the navlog's, else the registration of its aircraft). |
| `compute.ts` | `compute(navlog, aircraft)` turns a navlog into legs, totals and the fuel plan. Also the formatting helpers (`fmtHeading`, `fmtSigned`, `formatMinutes`, `round`). |
| `store.ts` | The localStorage-backed store: `useDatabase()` for components (via `useSyncExternalStore`) and `actions` to change it. |
| `upgrade.ts` | `upgradeNavlog` fills in fields that older versions did not store, for stored and for imported data. |
| `frequencies.ts` | Titles of the frequency sections, derived from the departure, destination and alternate when not set. |
| `placeholders.ts` | The sample values shown in empty form fields, taken from the example flight in `examples/`. |
| `help.ts` | `HELP`, the help text of every field and column, and `legHelp`, which words each value of a leg with the inputs it came from. Pure; see [Help](#help). |
| `transfer.ts` | Export file format, validation on import, saving a file (the File System Access API where the browser has it, a download elsewhere). |
| `openMeteo.ts` | The forecast from Open-Meteo: `forecastUrl` builds the request for the waypoints and the date, `parseForecast` turns the answer into a `Forecast` with the values at each waypoint's altitude per hour, `fetchForecast` does the network, `forecastMatches` and `forecastPoint` say whether a stored forecast is for the navlog as it is now. Also the opt-out under `navlog.forecast`. |

### `src/components/`

| File | Contents |
| --- | --- |
| `MapView.tsx` | The MapLibre map: base maps, labels toggle, route and leg labels as GeoJSON layers, draggable markers, click handling. |
| `aeroLayers.ts` | The OpenAIP overlay: its layers, the stored key, `checkAeroKey`, `setAeroVisible` and `aeroInfoAt` for the details popup. `aeroLayers.test.ts` validates the layers against the style specification; `aeroLayers.live.test.ts` runs against the live tiles when `OPENAIP_TOKEN` is set. |
| `SettingsDialog.tsx` | The settings that are not about one navlog: the appearance (`ThemeField.tsx`), the forecast opt-out and the user's OpenAIP key. |
| `placeName.ts` | `inferPlaceName`: the nearest named feature in the loaded vector tiles, for naming new waypoints. |
| `useForecast.ts` | The hook that keeps the forecast of the open navlog current, see [The forecast](#the-forecast). |
| `ForecastLine.tsx` | The line in the settings on the forecast of the open navlog: being fetched, fetched when or failed, with the button to fetch again. |
| `WaypointCard.tsx` | The editor for the selected waypoint over the map. |
| `NavlogTable.tsx` | The table with the waypoint rows and the leg rows, including the CAS and variation overrides. |
| `FlightPanel.tsx` | The tabs of the table part other than the legs: flight data, fuel plan, frequencies. One section per tab. |
| `AircraftDialog.tsx` | Aircraft list and form, with the deviation card. |
| `DataDialog.tsx` | Export and import. |

Components are plain function components. State that must survive a reload lives in the store; UI state (selected waypoint, open dialog, current view and tab) lives in `App`.

The table part is the same in both layouts: a tab strip with the legs table (`NavlogTable`) and the three sections of `FlightPanel`. On a desktop it is the lower pane of the split layout or the whole window; on a phone it is the table view. `App` keeps the tab in state and in `navlog.tab`.

### Routing

Which navlog is open, and whether the print view is shown, is in the URL fragment: `#/<navlog id>` and `#/<navlog id>/print`. It is the fragment and not the path because GitHub Pages serves static files and would answer a deeper path with a 404. `src/ui/route.ts` has the pure `parseRoute` and `formatRoute` (tested), `useRoute()` for `App`, and `navigate()`, which pushes a history entry, or replaces the current one with `{ replace: true }`.

`App` derives the navlog and the print view from the route instead of keeping them in state. The print view is the fourth entry of the desktop layout switch and the third of the phone bottom navigation, but unlike the others it is not kept in state or localStorage: choosing it navigates to the `/print` route, choosing another one navigates back, so the browser's Back button leaves the print view. A URL without a navlog falls back to `navlog.current` and is then rewritten to name that navlog. A URL that names a navlog the browser does not have shows a notice and no other navlog in its place. `App` also sets `document.title` to the navlog's title, which names bookmarks and the PDF. To make more of the UI state linkable, add it to `Route`.

## Data model and storage

The whole database is one JSON object in localStorage under the key `navlog.db`:

```json
{ "version": 1, "aircraft": [ ... ], "navlogs": [ ... ] }
```

A few UI preferences have keys of their own: `navlog.current` (the navlog that was open last, for URLs that name none), `navlog.layout` (the desktop split/map/table switch), `navlog.tab` (the tab of the table part), `navlog.mapview` (centre and zoom), `navlog.basemap`, `navlog.labels`, `navlog.aero`, `navlog.openaipKey` (the user's OpenAIP key, which is not part of an export), `navlog.forecast` (`0` while the automatic forecast is switched off) and `navlog.theme` (`light` or `dark`; absent while the system's choice is followed).

A navlog holds its waypoints inline, in route order. A waypoint has a position, an optional altitude (`null` means inherited), optional weather values, and optional CAS and variation overrides for the leg that starts there. A navlog refers to its aircraft by id. It also carries the date, the ETD (UTC, `HH:MM`, empty when not set) and the last fetched `forecast` (`null` until fetched): the hourly values per waypoint with the inputs they were fetched for, see [The forecast](#the-forecast).

Export files have the same shape plus a header (`format: "navlog"`, `version: 1`, `exportedAt`). Import validates the structure, fills in fields that older files lack, and merges by id.

When you add a field to `Navlog` or `Waypoint`, give it a default in `factory.ts`, and fill it in for old data in `upgradeNavlog` (`upgrade.ts`), which both the store and the importer apply, so that old data keeps loading.

## The computation

`compute()` in `src/model/compute.ts` is the heart of the app. For a navlog and its aircraft it walks the waypoints and produces one `Leg` per pair:

1. **Geometry**: distance and true course of the rhumb line from one waypoint to the next (`rhumbLine`). The map draws the same straight line.
2. **Altitudes**: `effectiveAltitudes` resolves inherited altitudes; the leg goes from the first waypoint's altitude to the second's and uses the mean for the air data.
3. **Weather**: each waypoint contributes what is entered there and, for what is not, the forecast at its planned time (`WaypointWeatherInfo`, with the source of each value). The waypoints with something become `WeatherSample`s along the route (distance from departure, altitude). `weatherAt` interpolates them at the middle of the leg; calm air and the standard atmosphere are the fallback. The planned times follow from the legs, whose winds come from the forecast, so with an ETD and a forecast the legs are computed twice: once from the entered values to get the times, then with the forecast at those times. The second pass moves the times by minutes, well within an hourly forecast.
4. **CAS**: cruise CAS, or `derivedCas` for a climbing leg, unless the waypoint has a `casOverride`.
5. **TAS**: from CAS, the pressure altitude (mean altitude corrected for QNH) and the temperature.
6. **Wind triangle**: WCA, TH and GS.
7. **Headings**: variation from the World Magnetic Model at the midpoint for the flight date (or `variationOverride`), applied as −E / +W to get MH; deviation from the aircraft's card to get CH.
8. **Time and fuel**: ETE from distance and GS, fuel from ETE and fuel flow, with running totals and the remaining distance and fuel.
9. **Altitude check**: `altitudeWarning` compares the rate the altitude change needs within the ETE with the aircraft's rate of climb or descent and sets `Leg.altitudeWarning` when the leg is too short. The table shows it; `altitudeWarningText` words it.

After the legs come the totals, the additional distance (at the average ground speed of the trip) and the fuel plan. `App` memoises `compute()` on the navlog and the aircraft, so it runs once per change.

`compute.test.ts` checks the structure of the result, the fuel plan, the overrides and a leg against values from the spreadsheet the app replaces.

## The forecast

The forecast comes from [Open-Meteo](https://open-meteo.com), whose free API needs no key, allows browser requests and is free for non-commercial use (CC BY 4.0, which the README credits). Nothing else of the app talks to a server, so this is the one place where data leaves the device: the positions and effective altitudes of the waypoints and the date, in one request per fetch. The settings have the opt-out (`navlog.forecast`); switching it off also drops the forecasts stored with the navlogs.

- `openMeteo.ts` asks for the hours of the flight date and the day after (a flight may cross midnight UTC), in UTC and knots: the surface wind at 10 m, the temperature at 2 m, the mean sea-level pressure, and wind, temperature and geopotential height at the pressure levels from 1000 to 500 hPa. Open-Meteo takes several locations in one request and answers with an array, one entry per location, each with an `elevation` and parallel `hourly` arrays (`null` where the model has nothing). `parseForecast` builds a vertical profile per hour from the levels above the ground (a level whose geopotential height is below the model's elevation is extrapolated by the model and left out) with the surface values at 10 m above the ground, and `profileAt` (`src/nav/forecast.ts`) interpolates it at the waypoint's altitude, linearly in height, the wind as a vector. What is stored per waypoint and hour is only the result: wind, temperature at the waypoint altitude and QNH, about 20 KB for a route of eight waypoints.
- A stored forecast is for the navlog as it is now when its date and, per waypoint, position and effective altitude are the ones it was fetched for (`forecastMatches`). Each point remembers them, so a waypoint that moved loses its forecast until the next fetch while the others keep theirs, and the order of the route does not matter.
- `useForecast` (`src/components/useForecast.ts`) runs in `App` for the open navlog. It fetches when the forecast is missing or stale, or older than an hour (`MAX_AGE_MS`), after a debounce of 800 ms so that a drag or a typed altitude settles, aborts a fetch its inputs have outrun, and stores the result with `actions.saveForecast`, which leaves `updatedAt` alone. Every ten minutes, and when the app comes back into view or online, it looks again. It returns the state the `ForecastLine` in the settings shows and a `refresh` for its button.
- A fetch can fail: Open-Meteo allows each IP address a budget per minute, hour and day, and a request for eight waypoints takes about 35 of the 600 per minute, so a busy shared address or quick edits of a long route get a 429 with a `Retry-After` header. `fetchForecast` gives up on a request without an answer after `FETCH_TIMEOUT_MS` and throws a `ForecastError` that says whether the failure can pass. `fetchForecastRetrying` then tries again by itself after a growing pause (`retryDelayMs`, at least as long as `Retry-After` asks) for no connection, no answer, a 429 or a server error; a request that Open-Meteo refuses, such as a date outside its range, is not repeated. The settings show the last failure while the retries run.
- `compute()` picks the hour: `seriesAt` interpolates the hourly values at the planned time over the waypoint, see [The computation](#the-computation). Without an ETD the forecast is fetched but not applied, and the settings say so.

## The map

`MapView` creates one MapLibre map per mount with the [OpenFreeMap](https://openfreemap.org) "liberty" vector style. On load it adds:

- a raster source and layer for the Esri World Imagery, inserted below the first symbol layer so that labels stay on top, and one for OpenTopoMap on top of everything; the base map buttons toggle their visibility. In the satellite view the labels of the vector style are recoloured white with a dark halo; the original paint is remembered and restored.
- the symbol layers of the base style are collected so that the labels button can hide them all. The base map buttons and the two toggles (labels, aeronautical overlay) are MapLibre controls built from plain DOM, with the icons of `src/ui/mapIcons.ts`.
- the aeronautical overlay of `aeroLayers.ts`, below the route: a vector source for the [OpenAIP](https://www.openaip.net) tiles with layers for airspaces, airports, navaids and reporting points. The tile endpoint, the `apiKey` query parameter and the zoom range are documented in OpenAIP's Tiles API reference (the Swagger UI at [docs.openaip.net](https://docs.openaip.net) reads it from `https://api.tiles.openaip.net/api/system/specs/v1/schema.json`); the documentation asks for an attribution link and says the tiles are rate-limited per second, without a number. The source-layer and property names are not documented: they come from OpenAIP's own style (`https://api.tiles.openaip.net/api/styles/openaip-default-style.json`) and the live tiles, which is why `aeroLayers.live.test.ts` checks them. The source starts at zoom 6 because a tile at zoom 4 is 2.5 MB.
- OpenAIP refuses browser requests without a key (403), so the users bring their own: `SettingsDialog` asks for it (the overlay toggle opens the settings when no key is stored), `storeAeroKey` keeps it under `navlog.openaipKey` and it goes into the tile URLs only. The source is added the first time the overlay is switched on with a key stored, so nothing is requested before. After a save in the settings, `App` bumps `aeroKeyVersion`, and `MapView` drops the overlay (`resetAero`) and builds it again with the new key, or leaves it away without one. A key OpenAIP does not know gets a 404 for every tile, which MapLibre takes for empty tiles and swallows, so `checkAeroKey` fetches one small tile with the key when it is saved and each time the overlay comes on; a rejected key switches the overlay off and opens the settings with a message. A 401 or 403 for a tile (`isAeroKeyError`) does the same, should OpenAIP ever answer that way. The service only checks the key on requests with an `Origin` header, as a browser sends; the live test sets one. A right click (`contextmenu`) opens a popup with what `aeroInfoAt` finds at that point.
- GeoJSON sources for the route (one `LineString` per leg, with a wide invisible `route-hit` layer for clicks on a leg) and for the leg labels (one point per leg midpoint, rotated along the leg).

Waypoints are MapLibre `Marker`s with a custom element (dot plus label). Dragging updates the route GeoJSON live and saves on `dragend`. Because the map handlers are registered once, they read the latest props from a ref.

New waypoints get their name from `inferPlaceName`, which queries the `openmaptiles` source for the `aerodrome_label`, `place`, `water_name` and `mountain_peak` layers and picks the nearest feature weighted by a reach per kind (a city reaches 4 NM, a hamlet 1 NM, an aerodrome 2 NM). The tiles label a lake along its centre line, not at a point, so the distance to a lake is the one to that line (`distanceToPathNm`). A click inside a lake or pond polygon of the `water` layer (`insideRings`) gives the lake a longer reach and more weight, so that the water of a wide lake is named after the lake.

MapLibre's web worker is loaded through `setWorkerUrl` with Vite's `?url` import, because the default worker URL does not survive bundling.

## Help

Every field and every computed value has a help text. The texts are data, in `src/model/help.ts`: `HELP` holds the static ones by key (a title, which is the full name of an abbreviated label, and one or more paragraphs), and `legHelp(leg, { navlog, aircraft })` returns, for one computed leg, a text per column that names the value and the inputs it came from, with the same rounding as the table. `help.test.ts` checks the texts against a computed navlog. Add an entry to `HELP` for every new field or column, and a case to `legHelp` for every new value of a leg.

The mechanism is in `src/ui/help.tsx`. An element opens the help by carrying a `data-help` attribute with the text and an optional `data-help-title`; `help(key)` and `helpText(text, title)` produce them, and `Field` is a `<label>` with the attribute, the label text, the ⓘ and the control. `HelpLayer`, mounted once in `App`, listens on the document and renders the one popover:

- With a pointer that hovers (`(hover: hover)`), the popover opens when the pointer rests on an element with `data-help` for a quarter of a second and closes when it leaves, and it opens while a field inside such an element has the focus, for keyboard users. A click on the ⓘ pins it.
- Without one, a tap opens it: on a column header, on a value of a leg, on the ⓘ, or on anything else with `data-help` that is not a control and not a label (a tap on a label focuses its field). A tap anywhere else, on the popover, or on the same element again closes it. A tap is also a click whose last `pointerdown` was a touch, for a laptop with a touch screen.
- Escape, scrolling and a resize close it. A `MutationObserver` follows the attribute while it is open, so that the text of a leg value changes as its field is edited, and closes it when the element leaves the DOM.

The popover is placed below the element, centred and clamped to the viewport, or above it when there is no room below; the arrow follows the element. It carries the `popover` attribute and is shown with `showPopover()`, which puts it into the top layer, above a modal `<dialog>` such as the aircraft form. The ⓘ is a `<span>` and not a `<button>`: a click on a label activates its first labelable descendant, which has to stay the field.

## Dark mode

The app has a light and a dark palette; the map tiles and the printed sheet are not themed. All colours of `styles.css` are custom properties declared on `:root` (light) and overridden on `:root[data-theme='dark']`, together with `color-scheme`, which turns the browser's own form controls and scrollbars dark as well. Do not write a colour literal anywhere else in the stylesheet: add a token to both lists instead. The exception is what sits on the map and reads against the tiles, like the waypoint markers and labels. MapLibre's controls are restyled through the same tokens; their icons are dark SVGs and are inverted in the dark palette.

`src/ui/theme.ts` owns the choice: `Theme` is `system`, `light` or `dark`, stored under `navlog.theme` (removed for `system`). `installTheme()` in `main.tsx` resolves it against `prefers-color-scheme`, writes the result to `data-theme` on `<html>` and into the `theme-color` meta tag, and keeps following the system while that is the choice. `useTheme()` gives `ThemeField` the choice and a setter. An inline script in `index.html` does the same resolution before the first paint, so that a dark page does not flash light; it reads the same key and must stay in step with `theme.ts`. The pure parts (`parseTheme`, `resolveScheme`, `applyScheme`) are tested in `theme.test.ts`.

## Printing

Everything about printing is in `src/print/`:

| File | Contents |
| --- | --- |
| `layout.ts` | The `PrintLayout` and `SheetProps` types and the papers. |
| `layouts.ts` | `PRINT_LAYOUTS`, the list of layouts in the order of the switch; the first is the default. |
| `PrintView.tsx`, `print.css` | The print view: toolbar with the layout switch, the sheet scaled to the screen, the `@page` rule and the `@media print` rules. |
| `ClassicSheet.tsx`, `classic.css` | The classic two-line form. |
| `KneeboardSheet.tsx`, `kneeboard.css` | The sheet for use in flight. |

A sheet is HTML with sizes in millimetres. Its root element has the class `sheet`, which is the paper: white, sized from the layout's `paper` through `--sheet-width` and `--sheet-height`, with a shadow on screen. On screen it is scaled down to the available width with CSS `zoom`, measured on the surrounding view (not on the scaled element itself, which would feed back). `@media print` hides everything but the sheet and resets the zoom; the `@page` size comes from the layout's paper, the margin is 8 mm. The PDF is whatever the browser's print dialog produces.

The check point column of the classic form is fitted to its texts by `useFitCheckPoints` in `ClassicSheet.tsx`: it is as wide as the longest name or note, between 22 and 34 mm, and the other columns share the rest of the table. Longer texts wrap. A check point that would make its row higher than the two lines of the form is set in smaller type, down to three quarters of the normal size; only then does the row grow. This is measured in the browser after rendering, since only the browser knows where the lines break, and it sets the custom properties `--fix-width` on the table and `--fix-scale` on the cell.

The pilot's choice of layout is kept in localStorage under `navlog.printLayout` as the layout's `id` (`readPrintLayout`, `storePrintLayout` in `layouts.ts`); an id that no longer exists falls back to the default.

To add a layout:

1. Write the sheet as a component taking `SheetProps` (the navlog, the aircraft and the computed legs), with `sheet` plus a class of its own on the root element, and a stylesheet next to it that the component imports. Scope every rule to that class.
2. Add an entry to `PRINT_LAYOUTS` in `layouts.ts` with an `id`, the texts for the switch and the `paper`. For a paper other than A4 landscape, define it in `layout.ts`.
3. Describe it in the user guide.

The switch, the scaling, the page setup and the stored choice need no change.

The kneeboard sheet is two grid columns with a gutter for the fold; its route strip sets the row height `--kb-h` from the number of waypoints so that the strip fills the page, and the type sizes follow it within limits.

## Phone layout

`useMediaQuery('(max-width: 800px)')` decides between the two layouts in `App`. On a phone the map and the table part are separate views with a bottom navigation (the print view is the third), the tab strip of the table part scrolls sideways, the top bar actions are in a menu, and dialogs are full-screen with a scrolling body. The CSS for it is the `@media (max-width: 800px)` block in `styles.css`. Inputs are 16 px there so that iOS does not zoom into them. The top bar puts its actions into that menu up to 1440 px already, in the `@media (max-width: 1440px)` block: below that width they do not all fit in one row with some fonts. The bar never wraps; a long navlog title is cut off in the select. A click outside the menu or Escape closes it.

The viewport meta tag in `index.html` has `viewport-fit=cover`: an installed app on Android is drawn edge to edge, under the status bar and the navigation bar, and only with it does the page get the size of those bars as `env(safe-area-inset-*)`; without it the insets are zero and the bottom navigation sits behind the navigation bar. `styles.css` pads the top bar by the top inset, the bottom navigation (and `.main` without one) by the bottom inset, the root element by the side insets, and the full-screen dialogs on phones by all four. On a desktop and in a browser tab the insets are zero and nothing changes. The page and the full-screen dialogs are `100svh` tall, the small viewport, not `100dvh`: nothing in the page scrolls, so the browser's bars never fold away and the two are the same in a browser, but the installed app on Android has laid the page out at a dynamic height taller than its window after a reload, with the bottom navigation below the screen, while the small viewport is never taller than what is shown.

## Offline and installation

The app is a progressive web app: a web app manifest makes it installable, and a service worker keeps a copy of the build on the device, so that the installed app, or the page in a browser that has opened it once, starts without a connection. Nothing of this touches the data, which is in localStorage either way, and nothing is sent anywhere. The map tiles and the forecast come from other origins and are not cached: offline, the map stays empty, the forecast stays as last fetched and stored with the navlog, and everything else works.

- `public/manifest.webmanifest` is the manifest, linked from `index.html` together with the Apple touch icon and the favicon. It names the app, starts it at `/navlog/` (its `scope`, `start_url` and `id` are the same as the `base` in `vite.config.ts`, which `pwa.test.ts` checks) and asks for a window of its own (`standalone`). The icons are the compass of the favicon: `public/icon.svg` is the source, and `npm run icons` (`scripts/icons.mjs`) renders it to the PNGs next to it with a headless Chrome, like the screenshot script: `icon-192.png` and `icon-512.png` as it is, and `icon-maskable-512.png` and `apple-touch-icon.png` filled to the edge with the drawing in the central 80 %, because Android and iOS cut their own shape out of those. Commit the PNGs after changing the SVG; the build does not render them.
- `src/sw.ts` is the service worker. It is not part of the page's bundle: the `serviceWorker` plugin in `vite.config.ts` compiles it on its own and writes it to `dist/sw.js`, with the build filled in as constants: the base `/navlog/`, the text of `index.html`, the list of the chunks and stylesheets (the MapLibre worker among them), the list of the files of `public/`, and a cache name made of a hash of all of that. On install the worker writes the page into a cache of that name and fetches the two lists into it, so that the app is complete offline from the first visit on. The page is embedded rather than fetched on purpose: GitHub Pages serves everything with `max-age=600`, so during an update a fetch of `/navlog/` could be answered from the browser's HTTP cache with the previous page, whose chunks have a different hash and are no longer on the server, and the app would be blank until the next release (this happened with the first releases that had a worker). The chunks and stylesheets are named after their content, so a copy from the HTTP cache is the right one; the files of `public/` are not and are requested with `cache: 'reload'`. On fetch it answers every navigation within its scope with the cached page (the navlog is in the URL fragment, which a service worker never sees) and everything else from the cache, ignoring the `Vary` header, since nothing in the build varies with the request and the preview server's `Vary: Origin` would otherwise keep the page's CORS requests for its own scripts from matching. Requests to other origins, the map tiles, pass it by. The file has the few worker types it needs declared inline, because the project is compiled with the DOM typings and the two libs cannot be mixed.
- A new build gives a new `sw.js` (the file list or the hash differs), which the browser notices when it checks for one: on each visit, and here also whenever the app comes back into view (`registration.update()` on `visibilitychange`), so that updates arrive while the app is being opened rather than in the middle of planning. The new worker installs beside the running one, fills its own cache, and then takes over at once (`skipWaiting`): it deletes the other `navlog-*` caches and claims every open page, and each page reloads on `controllerchange` (`src/pwa.ts`), so that none keeps running an old build whose files are gone. The reload is safe because everything the user typed is in localStorage; a number field commits on blur, so the page blurs the focused element first. The very first worker also claims the page, which is no reason to reload it, so `pwa.ts` reloads only a page that had a controller when it started.
- Chromium-based browsers fire `beforeinstallprompt` when the app may be installed; `pwa.ts` keeps the event and `SettingsDialog` shows an **Install Navlog on this device** button while it has one. The other browsers have the installation in their own menus, and the dialog says nothing then.

The worker exists in the production build only: the dev server has no file list to give it, and a worker would get in the way of hot reloading. To try it, run `npm run build` and `npm run preview`, and look at _Application → Service workers_ and _Cache storage_ in the browser's developer tools; _Offline_ in the _Network_ panel simulates the loss of the connection. Mind that a worker registered from the preview stays registered for `localhost:4173` until it is unregistered there. `pwa.test.ts` checks the manifest, the icons and the links in the page; the worker itself only runs in a browser, and the plugin that emits it is exercised by the build.

## Linting and formatting

[oxlint](https://oxc.rs/docs/guide/usage/linter) and [oxfmt](https://oxc.rs/docs/guide/usage/formatter) come from the oxc project that Vite and Vitest are built on. `npm run lint` runs both, `npm run format` rewrites the files.

- oxlint runs with the `correctness` and `suspicious` categories, the React hooks and React Compiler rules, and the type-aware rules (through `oxlint-tsgolint`), see `.oxlintrc.json`. Style rules that only argue with the code are switched off there. If a rule has to be silenced in one place, use `// oxlint-disable-next-line <rule>` with a comment that says why; for the React Compiler rules the comment has to stand in front of the hook call.
- oxfmt is Prettier-compatible: single quotes, line width 100 (`.oxfmtrc.json`). Markdown and the lock file are not formatted. Editors can use the Prettier integration or the oxfmt one.
- `lefthook.yml` defines a pre-commit hook that formats the staged files and lints the staged TypeScript. `npm ci` installs it (the `prepare` script). `LEFTHOOK=0 git commit` skips it when needed.

## Tests

```sh
npm test
```

Vitest runs every `src/**/*.test.ts` and `*.test.tsx`. The navigation maths and the model are covered; of the components, only the map-free parts of the OpenAIP overlay are.

- `upgrade.test.ts` checks `upgradeNavlog` against `upgrade.fixtures.ts`: navlogs as earlier versions of the app stored them, frozen as JSON. Every field of a fresh navlog has to come out of the upgrade with a compatible type, so a field added to `Navlog` without an upgrade fails here. When the stored shape changes, add a fixture of the shape before the change.
- `examples.test.ts` imports `examples/castellon-to-valencia.json` and computes it: the file has the shape the app stores today, and the flight has its aircraft and enough fuel. Add a new field of the data model to the file as well. The sample values in empty form fields (`src/model/placeholders.ts`) are taken from this flight, and the test checks that they still match. The screenshots in `docs/screenshots/` show this flight. `npm run screenshots` (`scripts/screenshots.mjs`) retakes them: it starts the dev server, loads the flight into a headless Google Chrome through `playwright-core` (set `CHROME` to use another Chromium binary) and writes the JPEGs. They use the dark appearance and satellite imagery with the OpenAIP overlay, which takes the key from `OPENAIP_TOKEN` or the `.env` file (see below); without a key the map is taken without the overlay. The forecast in the shots does not come from Open-Meteo: the script answers the app's request with `scripts/screenshots-forecast.json`, a recorded answer of Open-Meteo for this route, with its hours moved to the date of the flight. So the shots show the same weather each time and need no forecast service. The file has one location per waypoint; record it again (the answer to the request the app sends for a date Open-Meteo covers) when the number of waypoints of the example changes. 1600 × 1000 at 1.6× for the desktop (wide enough for the whole top bar), 390 × 664 at 3× for the phone (the map, the legs and the fuel tab), and the `.sheet` element for the two print layouts. Retake them whenever a change alters what they show, here or with the `screenshots` label on the pull request (see [Continuous integration](#continuous-integration-releases-and-deployment)), and look at the result: the script does not notice a dialog in the way or a map that has not finished loading.
- `forecast.test.ts` (in `src/nav/`) covers the profile and series interpolation and the clock helpers; `openMeteo.test.ts` the request URL, the parsing of a fake answer (levels below the ground, missing hours, a single location) and the staleness of a stored forecast. It also covers `fetchForecast` and `fetchForecastRetrying` against a fake `fetch` with fake timers: the kinds of failure, the timeout, the pauses and the abort. The request format is Open-Meteo's documented one.
- `store.test.ts` runs the localStorage store against an in-memory storage: loading and upgrading stored data, the fallback on unreadable data, saving, deleting, merging imports and the aircraft link.
- `pwa.test.ts` checks that the web app manifest, the icons in `public/` and the links in `index.html` agree with each other, see [Offline and installation](#offline-and-installation).
- `aeroLayers.test.ts` validates the overlay's layers against the MapLibre style specification (`@maplibre/maplibre-gl-style-spec`, so a typo in an expression fails here and not in the browser), and checks the key check and the details popup text with fake responses and features. `aeroLayers.live.test.ts` runs against the live OpenAIP service: the key is accepted, a wrong or missing one is turned down, and a tile over Munich still has the source-layers and properties the style reads. It needs an OpenAIP key in `OPENAIP_TOKEN`, from the environment or from a `.env` file at the root (ignored by git, `vite.config.ts` loads it), and is skipped without one. For a visual check of a change, run the dev server and look at it, on a narrow window too. For a scripted look, including touch on the phone views, start from `scripts/screenshots.mjs`.

## Continuous integration, releases and deployment

- `.github/workflows/ci.yml` runs on every pull request: typecheck, lint and formatting check, tests, build, on the Node.js version from `.nvmrc`. A newer run on the same branch cancels an older one. The repository secret `OPENAIP_TOKEN` (an OpenAIP API key) goes to the tests for the live OpenAIP test; without it, as in a pull request from a fork, that test is skipped. It also requires the title to follow [Conventional Commits](https://www.conventionalcommits.org/), for example `feat: add filter` or `fix: markers drifted`. Pull requests are squash-merged with the title as the commit message, so the title is what decides about a release.
- `.github/workflows/screenshots.yml` runs when a pull request gets the `screenshots` label. It runs `npm run screenshots` with the `OPENAIP_TOKEN` secret, the Google Chrome of the runner and Inter as the system font (the default DejaVu Sans is wider and wraps the top bar), commits changed JPEGs to the branch of the pull request, and removes the label again, so that adding it again takes them again. A second job pushes them with the repository secret `SCREENSHOTS_TOKEN`, because a push with the workflow token starts no CI run. It is a fine-grained personal access token for this repository only, with read and write access to its contents. The code of the pull request runs only in the first job, which has no token that can push; the second job installs nothing. It does not run for pull requests from forks.
- `.github/workflows/release.yml` runs on every push to `main`. It repeats the checks, and then:
  1. [semantic-release](https://semantic-release.gitbook.io/) works out the next version from the commits since the last tag, as configured in `.releaserc.json`: `feat` bumps the minor version, `fix`, `perf`, `refactor`, `build`, `style` and `revert` the patch version, and a `!` after the type or a `BREAKING CHANGE:` footer the major version. `docs`, `test`, `ci` and `chore` commits do not release, so use them only for changes that do not alter the built app. Renovate titles updates of runtime dependencies `fix(deps)` (released, listed under _Dependencies_) and everything else `chore(deps)`.
  2. If a release is due, it tags `main` (`vX.Y.Z`) and creates a GitHub release with generated notes.
  3. That tag is built with `APP_VERSION=X.Y.Z` and deployed to GitHub Pages. Nothing is deployed without a release.

The app shows its version next to the GitHub link, in the top bar on a desktop and in the menu on a phone. `vite.config.ts` injects it as `__APP_VERSION__`; builds without `APP_VERSION` show `dev-<commit>`. The version in `package.json` is a placeholder.

To deploy an existing release again, start the _Release_ workflow by hand with its tag. The repository's Pages source must be set to "GitHub Actions". semantic-release needs Node.js 26 or newer, so keep `.nvmrc` there.

### Branch and tag protection

Two repository rulesets (Settings → Rules) guard the history; they apply to everyone, administrators included.

- `main`: changes arrive by pull request only, squash-merged, with the `ci` check green and every review thread resolved. No approvals are required, since there is one maintainer. Commits must be signed (squash merges are signed by GitHub), the history stays linear, and the branch cannot be force-pushed or deleted.
- Tags: cannot be moved or deleted. Creating them is not restricted, because the release workflow creates the `vX.Y.Z` tags with the workflow token, and GitHub does not let the Actions app bypass a rule in a personal repository.

Renovate's automerge and the release workflow go through the same gates. The check does not have to be up to date with `main`, because Renovate runs once a day and would otherwise merge one update per day.

## Dependency updates

`.github/workflows/renovate.yml` runs a self-hosted Renovate daily, configured in `renovate.json` and `.github/renovate-global.json`. It needs the repository secret `RENOVATE_TOKEN`, a personal access token with `repo` and `workflow` scope, so that it can also update the GitHub Actions in the workflows. Renovate waits 3 days after a release, opens all pull requests at once, and merges minor, patch, pin and digest updates and lock file maintenance automatically once CI passes. Major updates stay open for review, and so do updates of oxfmt, which is pre-1.0 and may change the formatting.

## Conventions

- TypeScript in strict mode with `noUncheckedIndexedAccess`; prefer small pure functions, and keep anything that can be computed out of the stored data.
- The formatting is oxfmt's and the code is oxlint-clean; both run in the pre-commit hook and in CI.
- Commit messages and pull request titles follow Conventional Commits.
- Units: nautical miles, knots, feet, degrees true unless named otherwise, hPa, °C, minutes for times. Headings are kept as numbers in degrees and formatted only for display.
- No analytics, no third-party scripts beyond the map tiles and imagery.
