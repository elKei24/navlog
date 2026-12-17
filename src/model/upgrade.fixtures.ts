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
  'with frequency sections and departure, before the ETD and the forecast': `{
    "id": "n-2026-12-01",
    "title": "Round trip",
    "date": "2026-12-05",
    "pilot": "E. K.",
    "aircraftId": "ac-1",
    "callsign": "",
    "departure": "LECH",
    "destination": "LECH",
    "alternate": "LEVC",
    "alternateFuel": 4,
    "taxiFuel": 1,
    "reserveMinutes": 45,
    "fuelOnBoard": 36,
    "extraDistance": 0,
    "notes": "",
    "waypoints": [
      { "id": "w1", "name": "LECH", "note": "", "lat": 40.2123, "lon": 0.0697, "altitude": 1181,
        "vorIdent": "", "vorFreq": "", "weather": { "qnh": 1021 } },
      { "id": "w2", "name": "Morella", "note": "castle on the hill", "lat": 40.6197, "lon": -0.1,
        "altitude": 4500, "vorIdent": "", "vorFreq": "", "weather": {} },
      { "id": "w3", "name": "LECH", "note": "", "lat": 40.2123, "lon": 0.0697, "altitude": null,
        "vorIdent": "", "vorFreq": "", "weather": {} }
    ],
    "frequencySections": [
      { "id": "s1", "kind": "departure", "title": "", "frequencies": [{ "label": "TWR", "value": "120.680" }] },
      { "id": "s2", "kind": "destination", "title": "", "frequencies": [] },
      { "id": "s3", "kind": "alternate", "title": "", "frequencies": [] },
      { "id": "s4", "kind": "custom", "title": "Valencia FIS", "frequencies": [{ "label": "FIS", "value": "123.800" }] }
    ],
    "fieldElevationDeparture": "1181 ft",
    "fieldElevationDestination": "1181 ft",
    "defaultWeather": { "windDir": 300, "windSpeed": 12, "qnh": 1021, "temp": 9 },
    "createdAt": "2026-12-01T17:00:00.000Z",
    "updatedAt": "2026-12-01T17:20:00.000Z"
  }`,
};
