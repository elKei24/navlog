# Example data

`castellon-to-valencia.json` is one complete flight with its aircraft: from Castellón airport (LECH) over three reservoirs in the mountains and down the Palancia valley to Valencia (LEVC), in eastern Spain. Import it in the app with **Export / import**; see the [user guide](../docs/user-guide.md#export-and-import). Importing adds to what is already there and deletes nothing.

The aircraft, its registration and the pilot are fictional. The places are real, the weather is made up, and the frequencies and elevations are not kept current. Do not fly with it.

The flight uses most of what the app offers:

- weather entered at some waypoints and interpolated in between, QNH at the two aerodromes only
- altitudes that are inherited from the previous waypoint (Segorbe), climbs and descents
- a VOR at a waypoint, and notes on what to look for
- CAS and fuel flow overridden on the climb from the María Cristina reservoir
- an aircraft with a compass deviation card
- an alternate, additional distance and a 45-minute reserve in the fuel plan
- frequency sections for the departure, the destination and the alternate

The screenshots in `docs/screenshots/` show this flight. `src/model/examples.test.ts` imports the file and computes it, so it keeps loading as the app changes. When a field is added to the data model, add it here too.
