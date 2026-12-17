// Keeps the forecast of the open navlog current: fetches it when the route, the altitudes or the
// date change, and again when it has grown old, and stores it with the navlog.

import { useEffect, useReducer, useState } from 'react';
import {
  fetchForecastRetrying,
  forecastInputs,
  forecastMatches,
  MAX_AGE_MS,
  type ForecastInput,
} from '../model/openMeteo';
import { actions } from '../model/store';
import type { Navlog } from '../model/types';

/** Waits this long after the last change before fetching, so that a drag or a typed altitude settles. */
const DEBOUNCE_MS = 800;
/** How often the age of the forecast is looked at while the app is open. */
const TICK_MS = 10 * 60_000;

export type ForecastState =
  /** Switched off in the settings. */
  | { status: 'off' }
  /** Nothing to fetch: no waypoints, or no date. */
  | { status: 'idle' }
  | { status: 'loading' }
  /** Fetched, and still current. */
  | { status: 'current' }
  | { status: 'error'; message: string };

export interface ForecastStatus {
  state: ForecastState;
  /** Fetches again now. */
  refresh: () => void;
}

/** What one fetch is for, as a JSON key so that equal requests do not fetch twice. */
interface Request {
  id: string;
  date: string;
  inputs: ForecastInput[];
  attempt: number;
  tick: number;
}

export function useForecast(navlog: Navlog | undefined, enabled: boolean): ForecastStatus {
  const [fetching, setFetching] = useState<{ key: string; error?: string } | null>(null);
  const [attempt, refresh] = useReducer((n: number) => n + 1, 0);
  // Bumped now and then, so that an old forecast is fetched again, and when the app comes back
  // into view or online, which fetches at once what failed while it was away.
  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(bump, TICK_MS);
    const onVisible = () => document.visibilityState === 'visible' && bump();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', bump);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', bump);
    };
  }, []);

  // The key of one fetch: the same inputs do not fetch twice, a new attempt or tick does.
  const key =
    navlog && navlog.waypoints.length > 0 && navlog.date
      ? JSON.stringify({
          id: navlog.id,
          date: navlog.date,
          inputs: forecastInputs(navlog),
          attempt,
          tick,
        } satisfies Request)
      : null;
  const forecast = navlog?.forecast ?? null;
  const matches = navlog !== undefined && forecast !== null && forecastMatches(forecast, navlog);
  const fetchedAt = matches ? forecast.fetchedAt : null;

  useEffect(() => {
    if (!enabled || key === null) return;
    if (fetchedAt !== null && Date.now() - Date.parse(fetchedAt) < MAX_AGE_MS) return;
    const request = JSON.parse(key) as Request;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setFetching({ key });
      const failed = (error: string) => setFetching({ key, error });
      fetchForecastRetrying(request.inputs, request.date, controller.signal, failed).then(
        (f) => {
          actions.saveForecast(request.id, f);
          setFetching(null);
        },
        (e: unknown) => {
          if (controller.signal.aborted) return;
          failed(e instanceof Error ? e.message : String(e));
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, key, fetchedAt]);

  let state: ForecastState;
  if (!enabled) state = { status: 'off' };
  else if (key === null) state = { status: 'idle' };
  else if (fetching?.key === key)
    state =
      fetching.error === undefined
        ? { status: 'loading' }
        : { status: 'error', message: fetching.error };
  else if (matches) state = { status: 'current' };
  else state = { status: 'loading' };
  return { state, refresh };
}
