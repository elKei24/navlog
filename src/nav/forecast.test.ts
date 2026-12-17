import { describe, expect, it } from 'vitest';
import {
  dateMs,
  departureMs,
  FT_PER_M,
  HOUR_MS,
  isoDate,
  parseTime,
  profileAt,
  seriesAt,
  utcClock,
} from './forecast';

describe('profileAt', () => {
  const levels = [
    { heightM: 100, windDir: 270, windSpeed: 10, temp: 10 },
    { heightM: 1500, windDir: 270, windSpeed: 30, temp: 0 },
    { heightM: 3000, windDir: 180, windSpeed: 30, temp: -10 },
  ];
  it('is undefined without levels', () => {
    expect(profileAt([], 3000)).toBeUndefined();
  });
  it('holds the nearest level below and above the profile', () => {
    expect(profileAt(levels, 0)).toEqual({ windDir: 270, windSpeed: 10, temp: 10 });
    expect(profileAt(levels, 20000)).toEqual({ windDir: 180, windSpeed: 30, temp: -10 });
  });
  it('interpolates linearly in height', () => {
    const w = profileAt(levels, 800 * FT_PER_M)!;
    expect(w.windDir).toBeCloseTo(270);
    expect(w.windSpeed).toBeCloseTo(20);
    expect(w.temp).toBeCloseTo(5);
  });
  it('interpolates the wind as a vector', () => {
    const w = profileAt(levels, 2250 * FT_PER_M)!;
    expect(w.windDir).toBeCloseTo(225);
    expect(w.windSpeed).toBeCloseTo(30 * Math.SQRT1_2);
  });
  it('takes the levels in any order', () => {
    expect(profileAt([...levels].reverse(), 800 * FT_PER_M)).toEqual(
      profileAt(levels, 800 * FT_PER_M),
    );
  });
});

describe('seriesAt', () => {
  const start = Date.UTC(2026, 3, 18);
  const a = { windDir: 350, windSpeed: 10, temp: 10, qnh: 1010 };
  const b = { windDir: 10, windSpeed: 10, temp: 12, qnh: 1012 };
  const hours = [a, b, null];
  it('gives the hour itself on the hour', () => {
    expect(seriesAt(hours, start, start)).toEqual(a);
    expect(seriesAt(hours, start, start + HOUR_MS)).toEqual(b);
  });
  it('interpolates between the hours, the wind as a vector', () => {
    const w = seriesAt(hours, start, start + HOUR_MS / 2)!;
    expect(w.windDir).toBeCloseTo(0, 5);
    expect(w.windSpeed).toBeCloseTo(10 * Math.cos((10 * Math.PI) / 180), 5);
    expect(w.temp).toBeCloseTo(11);
    expect(w.qnh).toBeCloseTo(1011);
  });
  it('is undefined outside the series and next to a missing hour', () => {
    expect(seriesAt(hours, start, start - 1)).toBeUndefined();
    expect(seriesAt(hours, start, start + 3 * HOUR_MS)).toBeUndefined();
    expect(seriesAt(hours, start, start + 1.5 * HOUR_MS)).toBeUndefined();
    expect(seriesAt([], start, start)).toBeUndefined();
  });
});

describe('the clock', () => {
  it('parses HH:MM and refuses the rest', () => {
    expect(parseTime('09:30')).toBe(570);
    expect(parseTime('9:05')).toBe(545);
    expect(parseTime('')).toBeNull();
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('9.30')).toBeNull();
  });
  it('turns a date and an ETD into a UTC time', () => {
    expect(dateMs('2026-04-18')).toBe(Date.UTC(2026, 3, 18));
    expect(dateMs('')).toBeNull();
    expect(dateMs('2026-13-45')).toBeNull();
    expect(departureMs('2026-04-18', '09:30')).toBe(Date.UTC(2026, 3, 18, 9, 30));
    expect(departureMs('2026-04-18', '')).toBeNull();
    expect(departureMs('', '09:30')).toBeNull();
  });
  it('formats a time as a UTC date and clock', () => {
    const t = Date.UTC(2026, 3, 18, 23, 59);
    expect(isoDate(t)).toBe('2026-04-18');
    expect(utcClock(t)).toBe('23:59');
    expect(isoDate(t + 60_000)).toBe('2026-04-19');
  });
});
