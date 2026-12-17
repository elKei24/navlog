# User guide

Navlog is a VFR navigation log in the browser: <https://elkei24.github.io/navlog/>. You plan the route on a map, enter what you know about the weather, and get a navigation log in the layout of the classic paper form, ready to print or to save as PDF.

Everything you enter is stored in the browser you use, on the device you use. Nothing is sent anywhere. Use **Export / import** to keep a backup or to move data to another device. Once opened, the app also works [without a connection](#offline-and-as-an-app) and can be installed like an app.

## Contents

- [The screen](#the-screen)
- [Aircraft](#aircraft)
- [Planning a flight](#planning-a-flight)
  - [The route on the map](#the-route-on-the-map)
  - [The navlog table](#the-navlog-table)
  - [Altitudes](#altitudes)
  - [Weather](#weather)
  - [Flight data and fuel](#flight-data-and-fuel)
- [Printing](#printing)
- [Export and import](#export-and-import)
- [Offline and as an app](#offline-and-as-an-app)
- [How the numbers are derived](#how-the-numbers-are-derived)
- [On a phone](#on-a-phone)

## The screen

![The map with the route and the navlog table below it](screenshots/desktop-map.jpg)

The top bar holds the list of your navlogs and the buttons to create, duplicate and delete one, and to open the aircraft settings, the export and import dialog and the settings (the appearance, the weather forecast and the OpenAIP key, see below). In a narrow window these buttons are in the menu behind the **☰** button.

Every field and every number explains itself. On a desktop, rest the pointer on a label, on a column header of the legs table or on a value in a leg row, or put the cursor into a field: a note says what the field is for and how to use it, and for a computed value how it came about from the inputs, for instance "85 kt: CAS 80 kt at a pressure altitude of 3601 ft and 13 °C". On a phone, tap a column header, a value in a leg row or the ⓘ next to a label; tap anywhere else to close the note. Until you have a navlog, the app shows the first steps instead of the map.

Navlog comes in a light and a dark appearance and follows the system's choice. **Settings** lets you pick one for this browser instead. The map and the printed sheet keep their colours either way.

The address in the browser follows what you open: every navlog has an address of its own, and so has its print view (the same address with `/print` at the end). Bookmark one to get straight back to it, and use the browser's Back button to return from the print view or to the navlog you had open before. Such a link works only in the browser that holds the navlog, because the navlogs never leave the device; elsewhere the app says that the navlog is not there. Opening the app without such an address shows the navlog that was open last.

On a large screen the map takes the upper part and the table takes the lower part. The **Split / Map / Table / Print** switch next to the navlog list shows only the map or only the table when you want more room for one of them, or the [print view](#printing); the choice between the first three is remembered. The table part has four tabs: **Legs**, the navlog table itself, and **Flight**, **Fuel** and **Frequencies** for everything about the flight that is not a waypoint. The tab is remembered as well. On a phone, the map, the table and the print view are three separate views with a navigation bar at the bottom; the table view has the same four tabs.

## Aircraft

![The aircraft dialog](screenshots/aircraft.jpg)

Open **Aircraft** in the top bar. Each aircraft has:

| Field | Used for |
| --- | --- |
| Registration, type | Printed in the header of the log. The registration is also the call sign of a flight unless the flight sets its own. |
| Cruise CAS, climb CAS | The calibrated airspeed of each leg: the cruise value, or a mix of climb and cruise on legs that climb. |
| Rate of climb | How much of a climbing leg is flown at climb speed, and whether a climb fits into its leg. Also printed as "RoC" on the classic sheet. |
| Rate of descent | Whether a descent fits into its leg. |
| Fuel flow, fuel unit | Fuel per leg and the fuel plan. Gallons or litres, the whole log uses the unit of the aircraft. |
| Compass deviation card | For each magnetic heading 000, 030, …, 330, the compass heading to steer. The deviation of a leg is interpolated between the two nearest entries. Leave the card untouched if you have none; it then adds nothing. |

A navlog refers to its aircraft, so a change to the aircraft shows in every navlog that uses it. Deleting an aircraft keeps the navlogs, they only lose the link.

## Planning a flight

Create a navlog with **New**, pick the aircraft in the toolbar of the table, and place the waypoints.

### The route on the map

- **Click** on an empty spot to add a waypoint after the selected one, or at the end of the route if none is selected.
- **Click on a leg** to insert a waypoint into that leg.
- **Drag** a marker to move its waypoint. The leg labels follow while you drag.
- **Click a marker** to select it. The card in the corner of the map edits the name, a note (what to look for), the altitude, the position and the order, and deletes the waypoint.

A new waypoint is named after the nearest named place in the loaded map: an aerodrome by its ICAO code, otherwise a town, village, lake or mountain peak nearby. A town is found from further away than a hamlet, and a click on the water of a lake gets the name of the lake rather than that of a town on its shore. Only places in the map tiles that are loaded are known, so zoom in a little when you want a village rather than the nearest town. Where nothing is near, the waypoint is called "WP n". A name you have not typed yourself follows the marker when you drag it; a name you typed stays.

Each leg is labelled with its true course and distance. The buttons at the right edge switch between satellite imagery (globe), the street map (map) and the topographic map (mountains); below them, the tag button hides or shows the place names and other labels, and the aeroplane button the aeronautical overlay.

The aeroplane button shows airspaces, airports, navaids and reporting points from [OpenAIP](https://www.openaip.net): danger, restricted and prohibited areas in red, control zones and other controlled airspace in blue, each labelled with its vertical limits. Airways and airspace that starts at FL 195 or above are left out. Right-click the map (long press on Android) to list what is at that point.

OpenAIP only serves this data with an API key, so the overlay needs your own: create a free account at OpenAIP, request an API client on the **API Clients** page of your profile and enter its key under **Settings**, which the aeroplane button opens when no key is stored yet. The key is checked with OpenAIP before it is saved; the same place changes or removes it. The key is stored in this browser only, is sent to OpenAIP with the map tiles and nowhere else, and is not part of an export; OpenAIP asks you to treat it like a password. The overlay appears from about 500 km across the screen inwards; airfields without an ICAO code appear when zoomed in further. The data is maintained by a community and may be out of date or incomplete: it is not for navigation, so check the AIP and the NOTAMs.

### The navlog table

![The Flight tab below the map](screenshots/desktop-flight.jpg)

The **Legs** tab lists the same waypoints with the derived legs in between. The waypoint rows are where you type; the leg rows show what follows from it.

Per waypoint: name and note, the VOR ident and frequency to print next to it, the altitude, and the weather (wind direction and speed, temperature, QNH). The arrows at the right move a waypoint up or down the route, **×** deletes it. **Reverse route** turns the whole route around, and **+ Waypoint** appends one near the last.

Per leg: TC, altitude, the weather used, CAS, TAS, WCA, TH, variation, MH, deviation, CH, leg distance, distance remaining, GS, ETE, cumulative time, fuel for the leg and fuel remaining.

Three values in the leg rows can be overridden: the **CAS** of the leg, the **variation** and the **fuel flow** (FF). Each field shows the derived value as a placeholder; type a value to override it and clear the field to go back. Type the variation east-positive, as it is printed on charts; the log shows and prints it as −E / +W like the paper form. A fuel flow override changes the fuel of that leg only; the contingency, the final reserve and the additional distance keep the aircraft's cruise flow.

Interpolated weather values and inherited altitudes are shown in italics.

Every value of a leg row explains itself with the inputs it came from: the TAS with the pressure altitude and temperature, the WCA with the wind and the course, the deviation with the two card entries it was interpolated between, the fuel remaining with the fuel on board and the taxi fuel. Rest the pointer on the value, or tap it on a phone. The column headers explain the columns.

### Altitudes

An altitude is entered at a waypoint and holds until the next waypoint that has one. A leg runs from the altitude of its first waypoint to the altitude of its second; climbing legs are flown partly at climb speed.

If a leg is too short for its climb or descent at the aircraft's rate of climb or descent, the altitude of the leg is marked ⚠ in red and a line above the table says how long the change takes and what rate the leg would need. The check uses the leg's planned time, so it follows the wind. Lengthen the leg, change the altitudes, or spread the change over more legs. Without an aircraft, or with a rate of 0, nothing is checked.

You can leave the altitude of a waypoint empty. It then flies at the altitude of the previous waypoint, and keeps following it: change the previous waypoint's altitude, and every following waypoint without an altitude of its own changes with it. New waypoints start that way. The inherited altitude is shown in italics. The first waypoint without an altitude uses 3000 ft.

### Weather

The weather comes by itself: Navlog fetches a forecast from [Open-Meteo](https://open-meteo.com) for every waypoint and shows it in italics in the empty weather fields of the legs table. For each waypoint it takes the wind and the temperature at the altitude of the waypoint and the mean sea-level pressure as QNH, for the planned time there: the ETD of the **Flight** tab plus the times of the legs up to it. Enter the ETD in UTC; without one the forecast is fetched but not used. The forecast is fetched when the route, the altitudes or the date change, and again when it is older than an hour; **Settings** says when it was fetched and has a button to fetch it again. It is stored with the navlog, so it is there offline and in an export. Open-Meteo answers for about three months back and sixteen days ahead; outside that, or without a connection, the settings say why there is none. When the fetch fails for a reason that can pass, such as no connection or too many requests, Navlog tries again by itself.

Nothing you type is overwritten: enter a value at a waypoint and it wins over the forecast there, field by field, so you can keep the forecast wind and put in the QNH from the ATIS. The help of each leg value says where it came from, with the forecast times.

The forecast sends the positions and altitudes of the waypoints and the date of the flight to Open-Meteo, nothing else. If you would rather keep the route on your device, switch **Fetch the forecast from Open-Meteo** off under **Settings**; the forecasts stored so far are dropped, and you enter the weather yourself.

Enter the weather you have, where you have it. Each of wind, temperature and QNH is independent, so you can enter the wind forecast at three points and the QNH at the two airfields only.

- **Wind** is interpolated as a vector between the entries along the route.
- **Temperature** is reduced to sea level with the ISA lapse rate at the altitude of the waypoint where it was entered, interpolated, and brought back to the altitude of the leg. The temperature at an airfield at 20 ft thus gives the right value for a leg at 3000 ft.
- **QNH** is interpolated between the entries. QNH is already a sea-level value, so it needs no altitude correction; the pressure at the cruising altitude is derived from it.

Beyond the first and the last entry the nearest entry is used, so a single entry sets the value for the whole route. Where nothing is entered at any waypoint and no forecast applies, the legs fly in calm air of the standard atmosphere: no wind, 1013 hPa and ISA at the altitude of the leg.

The weather of a leg is taken at the middle of the leg, at the mean altitude of the leg.

### Flight data and fuel

The tabs next to **Legs** hold everything that is not a waypoint:

- **Flight**: title, date and ETD in UTC, pilot, call sign (defaults to the registration of the aircraft), departure and destination (default to the first and last waypoint), alternate, the field elevations and notes. The ETD is printed next to the date and gives each waypoint its planned time for the forecast. The notes are printed in the notes box of the sheet.
- **Fuel**: taxi fuel, trip fuel (sum of the legs), contingency (the larger of 5 minutes and 5 % of the trip), fuel to the alternate, final reserve (in minutes), fuel for the additional distance, the total required, the fuel on board and the margin. The margin turns red when the fuel on board is not enough.
- **Additional distance** is entered below the legs table: a distance on top of the trip, flown at the average ground speed of the trip, for the fuel plan and the totals of the sheet.
- **Frequencies** in sections. A new navlog has one section each for the departure, the destination and the alternate; their titles follow those names unless you type your own. Add sections for en-route stations (FIS, a TMA, a CTR you cross), rename them and remove the ones you do not need. Each section is one column of the frequency box on the sheet, two side by side.

The date matters: the magnetic variation is computed from the World Magnetic Model for the date of the flight.

## Printing

![The printed sheet](screenshots/print.jpg)

The **Print** view shows the sheet as it will be printed, in A4 landscape. Use the **Print / save as PDF** button and choose "Save as PDF" in the browser's print dialog to get a PDF file. If the browser does not pick up the paper size, set it to A4 landscape and keep the scale at 100 %. The browser suggests the navlog's title as the file name. The print view can be bookmarked, see [The screen](#the-screen).

The check point column of the classic form is as wide as its longest name or note, up to a limit. Longer texts wrap onto several lines and are printed in smaller type so that the row keeps its height; a text that is too long even for that makes its row higher.

The sheet has the layout of the traditional two-line navlog: the upper line of each leg carries course, altitude, wind, CAS, TC, TH, MH, CH, the leg distance, GS, ETE and fuel; the lower line the temperature, TAS, WCA, variation, deviation, the remaining distance and the remaining fuel. The ATE, ATA and "Act." columns and the ATIS box stay empty for the flight.

### Kneeboard

![The kneeboard sheet](screenshots/kneeboard.jpg)

The switch in the print toolbar selects between the **Classic** form and the **Kneeboard** sheet; the choice is remembered. The kneeboard sheet leaves out everything that only matters while planning (variation, deviation, CAS, TAS, temperature, the fuel breakdown per leg) and prints what you read and write in the air, in larger type. It is A4 landscape as well; fold it at the marks to two A5 pages.

The left half is the route, read from top to bottom. Each waypoint has a circle to tick, its name and note, the VOR, the planned time since take-off (T+), boxes for the ETA and the ATA, and the fuel that should be left there. Write the take-off time into the box marked T/O and add the T+ values to get the ETAs. Between two waypoints stands the leg: the compass heading to steer, the true course of the leg, the altitude with an arrow where you climb or descend to it, the distance, the time, and the ground speed and wind the plan assumes, to compare with what you find. The course is the line drawn on the map, so it is what to look along to find the next reference point when the heading you fly differs from the plan.

The right half holds a box per aerodrome for the ATIS, the frequencies with a free line per section, the fuel figures that matter in flight (fuel at take-off, endurance, trip, alternate, reserve and what is spare) with boxes for fuel checks, the block and Hobbs times, and room for clearances and notes with the squawk. Your flight notes are printed there.

The rows shrink with the number of waypoints; up to about 17 waypoints fit on one page.

## Export and import

**Export / import** writes and reads JSON files.

- **This navlog** exports the open navlog together with the aircraft it uses, so the file stands on its own.
- **Aircraft** exports one aircraft.
- **Everything** exports all navlogs and aircraft, the full backup.

Browsers that can (Chrome and Edge on a desktop) ask where to save the file and let you rename it; the others download it under a suggested name. The dialog says which of the two applies.

To import, choose a file with **Choose a file…** or drop it onto the import area. The dialog lists what the file holds and what is already on the device before anything is changed. Importing merges: an entry that already exists on the device (same id) is replaced by the imported version, everything else is added. Nothing is deleted by an import.

To try the app with something in it, import [`examples/castellon-to-valencia.json`](../examples/castellon-to-valencia.json) from the repository: the flight shown in the screenshots of this guide, with its aircraft. Both are fictional; [`examples/README.md`](../examples/README.md) says what the flight shows.

## Offline and as an app

Navlog keeps a copy of itself on your device the first time you open it, so that it starts and works without a connection from then on: in the air, at an airfield without reception, or on a plane's kneeboard. Only the map needs a connection for its tiles; the route, the table, the aircraft and the printing work either way. The data was always on the device, see above.

You can also install Navlog like an app, with an icon on the home screen or in the start menu and a window of its own, without the browser's address bar. **Settings** has an **Install Navlog on this device** button in browsers that offer it that way (Chrome and Edge); the others have it in their own menu: **Add to Home Screen** in the share menu of Safari on an iPhone or iPad, **Add to Home screen** in the menu of Firefox on Android, **Install app** or **Add to Dock** in the menus of Chrome, Edge and Safari on a desktop.

When a new version of Navlog is out, the copy on your device fetches it in the background the next time you open the app with a connection, and the page reloads with it, with everything you entered still there. The version that is running is shown next to the GitHub link.

## How the numbers are derived

| Value | Source |
| --- | --- |
| TC, distance | Rhumb line between the waypoints: a constant true course, the straight line drawn on the map. On VFR leg lengths it is within a few metres of the great circle. |
| Altitude | Entered per waypoint, inherited from the previous waypoint when empty. A leg runs from the altitude of its first to that of its second waypoint. |
| CAS | Cruise CAS, or on a climbing leg a distance-weighted mix of climb and cruise CAS, the climb distance following from the rate of climb and the climb CAS. Can be overridden per leg. |
| TAS | CAS / √σ, with the density ratio σ from the pressure altitude (mean altitude of the leg corrected for the QNH) and the temperature. |
| WCA, TH, GS | Wind triangle with the interpolated wind at the middle of the leg. |
| Variation | World Magnetic Model (WMM 2025) at the middle of the leg for the date of the flight. Can be overridden per leg. Shown as −E / +W. |
| MH | TH + variation (as −E / +W). |
| Deviation, CH | Interpolated from the deviation card of the aircraft for the MH; CH = MH + deviation. |
| ETE | Distance / GS. |
| Fuel | ETE × fuel flow; the aircraft's cruise flow unless overridden on the leg. |
| Contingency | max(5 min, 5 % of trip fuel). |
| Additional distance | Flown at the average ground speed of the trip. |

## On a phone

![The map, the legs and the fuel plan on a phone](screenshots/phone.jpg)

On a small screen the map, the table and the print view are separate views, switched with the bar at the bottom; the tabs at the top of the table view switch between the legs, the flight data, the fuel plan and the frequencies. The menu behind the **☰** button holds the actions of the top bar. The help opens on a tap, on a column header, on a value of a leg or on the ⓘ next to a label, and closes on a tap anywhere else. In the legs table, the check point column stays in view while you scroll sideways. The hint on how to use the map is folded behind the **?** button at its bottom left; it shows by itself while the route is still empty and folds away when you move the map.
