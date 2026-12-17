// The line in the settings on the forecast of the open navlog: being fetched, fetched when, or what went wrong, with the button to fetch again.

import type { ReactNode } from 'react';
import type { Computed } from '../model/compute';
import type { Navlog } from '../model/types';
import { utcClock } from '../nav/forecast';
import { help } from '../ui/help';
import type { ForecastStatus } from './useForecast';

/** One line on the forecast: switched off, being fetched, fetched when, or what went wrong. */
export function ForecastLine({
  navlog,
  computed,
  forecast,
}: {
  navlog: Navlog | undefined;
  computed: Computed | null;
  forecast: ForecastStatus;
}) {
  const { state, refresh } = forecast;
  if (!navlog || !computed || state.status === 'off') return null;
  const fetched = navlog.forecast;
  const applied = computed.waypoints.some((w) => w.forecast !== undefined);
  let text: ReactNode;
  switch (state.status) {
    case 'idle':
      text = 'The forecast is fetched once the route has waypoints and the flight a date.';
      break;
    case 'loading':
      text = fetched
        ? `Forecast from Open-Meteo, fetched ${utcClock(Date.parse(fetched.fetchedAt))} UTC; fetching again…`
        : 'Fetching the forecast from Open-Meteo…';
      break;
    case 'current':
      text = `Forecast from Open-Meteo for ${fetched!.date}, fetched ${utcClock(Date.parse(fetched!.fetchedAt))} UTC.`;
      break;
    case 'error':
      text = (
        <>
          {fetched &&
            `Forecast from Open-Meteo, fetched ${utcClock(Date.parse(fetched.fetchedAt))} UTC. `}
          <span className="error">Could not fetch the forecast: {state.message}.</span>
        </>
      );
      break;
  }
  const noEtd =
    fetched && !navlog.etd
      ? ' Enter the ETD in the Flight tab to use it: the forecast is taken for the planned time at each waypoint.'
      : '';
  const partial =
    applied && computed.waypoints.some((w) => w.forecast === undefined && w.time !== null)
      ? ' Some waypoints have no forecast for their time.'
      : '';
  return (
    <p className="forecast-status" {...help('forecast')}>
      <span>
        {text}
        {noEtd}
        {partial}
      </span>
      {state.status !== 'idle' && (
        <button type="button" onClick={refresh} disabled={state.status === 'loading'}>
          {state.status === 'error' ? 'Retry' : 'Fetch again'}
        </button>
      )}
    </p>
  );
}
