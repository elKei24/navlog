// Navlogs exactly as earlier versions of the app stored them, as JSON. Frozen on purpose: when a
// field is added to `Navlog`, `upgradeNavlog` has to fill it in for these, so that data from
// localStorage and from exported files keeps loading. Add a fixture when the stored shape changes.

export const STORED_NAVLOGS: Record<string, string> = {
  'first version: frequency lists, every waypoint with an altitude': `{
    "id": "n-2026-04-10",
    "title": "Castellón – Morella",
    "date": "2026-04-11",
    "pilot": "E. K.",
    "aircraftId": "ac-1",
    "callsign": "",
    "alternate": "LECH",
    "alternateFuel": 3,
    "taxiFuel": 1,
    "reserveMinutes": 45,
    "fuelOnBoard": 30,
    "extraDistance": 0,
    "notes": "",
    "waypoints": [
      { "id": "w1", "name": "LECN", "note": "", "lat": 40.2139, "lon": 0.0733, "altitude": 20,
        "vorIdent": "", "vorFreq": "", "weather": {} },
      { "id": "w2", "name": "Morella", "note": "castle on the hill", "lat": 40.6197, "lon": -0.1,
        "altitude": 4500, "vorIdent": "", "vorFreq": "", "weather": { "windDir": 270, "windSpeed": 15 },
        "casOverride": 90 }
    ],
    "frequencies": [{ "label": "LECN TWR", "value": "118.100" }],
    "alternateFrequencies": [{ "label": "LECH INFO", "value": "123.500" }],
    "fieldElevationDeparture": "20 ft",
    "fieldElevationDestination": "",
    "defaultWeather": { "windDir": 0, "windSpeed": 0, "qnh": 1013, "temp": null },
    "createdAt": "2026-04-10T18:00:00.000Z",
    "updatedAt": "2026-04-10T18:30:00.000Z"
  }`,
  'with departure and destination, inherited altitudes, still frequency lists': `{
    "id": "n-2026-05-02",
    "title": "Coastal",
    "date": "2026-05-03",
    "pilot": "",
    "aircraftId": null,
    "callsign": "EC-ABC",
    "departure": "LECN",
    "destination": "LEVC",
    "alternate": "",
    "alternateFuel": 0,
    "taxiFuel": 0,
    "reserveMinutes": 30,
    "fuelOnBoard": 0,
    "extraDistance": 5,
    "notes": "VFR along the coast",
    "waypoints": [
      { "id": "w1", "name": "LECN", "note": "", "lat": 40.2139, "lon": 0.0733, "altitude": 1500,
        "vorIdent": "", "vorFreq": "", "weather": {}, "fuelFlowOverride": 7 },
      { "id": "w2", "name": "Sagunto", "note": "", "lat": 39.68, "lon": -0.27, "altitude": null,
        "vorIdent": "", "vorFreq": "", "weather": { "qnh": 1020 }, "variationOverride": 0.5 },
      { "id": "w3", "name": "LEVC", "note": "", "lat": 39.4893, "lon": -0.4816, "altitude": 230,
        "vorIdent": "VLC", "vorFreq": "113.700", "weather": {} }
    ],
    "frequencies": [],
    "alternateFrequencies": [],
    "fieldElevationDeparture": "",
    "fieldElevationDestination": "230 ft",
    "defaultWeather": { "windDir": 90, "windSpeed": 10, "qnh": 1018, "temp": 22 },
    "createdAt": "2026-05-02T09:00:00.000Z",
    "updatedAt": "2026-05-02T09:45:00.000Z"
  }`,
};
