/**
 * Sample values shown in empty form fields. They are taken from the example flight in
 * `examples/castellon-to-valencia.json`, so the app, the docs and the screenshots show the
 * same fictional flight; `examples.test.ts` checks that they still match it.
 */
export const PLACEHOLDER = {
  aircraftType: 'C172',
  alternate: 'LECN',
  fieldElevationDeparture: '1181 ft',
  fieldElevationDestination: '240 ft',
  frequencyLabel: 'TWR',
  frequencyValue: '120.680',
} as const;
