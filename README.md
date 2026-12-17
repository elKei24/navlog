# Navlog

[![CI](https://github.com/elKei24/navlog/actions/workflows/ci.yml/badge.svg)](https://github.com/elKei24/navlog/actions/workflows/ci.yml)
[![Release](https://github.com/elKei24/navlog/actions/workflows/release.yml/badge.svg)](https://github.com/elKei24/navlog/actions/workflows/release.yml)
[![Renovate](https://github.com/elKei24/navlog/actions/workflows/renovate.yml/badge.svg)](https://github.com/elKei24/navlog/actions/workflows/renovate.yml)

**Open the app: <https://elkei24.github.io/navlog/>**

A VFR navigation log that runs entirely in the browser. Place the waypoints on a map, enter the weather you know, and print the finished log as a PDF in the layout of the classic paper form. There is no server and no account: the data is stored in the browser and can be exported as a file. The only thing that leaves your device is the request for the weather forecast, the positions of the waypoints, and that can be switched off.

![The map with the route and the navlog table below it](docs/screenshots/desktop-map.jpg)

## Highlights

- **Plan on the map.** Click to add waypoints, drag them around, click on a leg to insert one. New waypoints are named after the nearest aerodrome, village, lake or peak. Satellite imagery, a street map or a topographic map, with place names that can be switched off.
- **The log writes itself.** Course, distance, true and compass headings, ground speed, time and fuel are derived for every leg from the positions, the aircraft and the weather, and update as you edit.
- **Weather where you know it.** Enter wind, temperature and QNH at any waypoint; the legs in between get interpolated values.
- **Altitudes that follow.** A waypoint without an altitude flies at the altitude of the previous one, also when that one changes later.
- **Your aircraft.** Cruise and climb speeds, rate of climb, fuel flow and the compass deviation card, kept per aircraft.
- **Fuel plan.** Taxi, trip, contingency, alternate, final reserve and additional distance against the fuel on board.
- **Print to PDF.** An A4 landscape sheet in the layout of the traditional form, with room for the actual times, or a kneeboard sheet reduced to what is needed in flight.
- **Explains itself.** Every field and every number has a help text: what it is for, and for a computed value how it came about from the inputs. Hover over it, or tap it on a phone.
- **Phone and desktop.** One layout for a large screen, and a map, a table and a flight view with a bottom navigation on a phone.
- **Your data stays yours.** Everything lives in the browser. Export a single navlog, a single aircraft or everything as JSON and import it on another device.
- **Works offline, installs as an app.** Once opened, the app starts without a connection; only the map tiles need one. Install it from the browser's menu for an icon on the home screen or in the start menu and a window of its own.

![The map, the navlog table and the flight view on a phone](docs/screenshots/phone.jpg)

![The printed sheet](docs/screenshots/print.jpg)

## Documentation

- [User guide](docs/user-guide.md): how to plan a flight, what each field means, and how the numbers are derived.
- [Example data](examples/README.md): a complete flight to import and play with.
- [Developer guide](docs/developer-guide.md): how the code is organised, how to run it, and how it is built and deployed.

## Quick start for developers

Needs a current Node.js LTS.

```sh
npm ci
npm run dev        # http://localhost:5173/navlog/
npm run check      # typecheck, tests, build
```

## Credits

Map data from [OpenFreeMap](https://openfreemap.org) and [OpenMapTiles](https://openmaptiles.org), © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Satellite imagery by Esri, Maxar, Earthstar Geographics and the GIS User Community. Topographic map by [OpenTopoMap](https://opentopomap.org) (CC-BY-SA). Aeronautical data by [OpenAIP](https://www.openaip.net) (CC BY-NC 4.0). Weather data by [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Magnetic variation from the World Magnetic Model via [geomagnetism](https://github.com/naturalatlas/geomagnetism). Maps rendered with [MapLibre GL JS](https://maplibre.org).

## Licence

[MIT](LICENSE)
