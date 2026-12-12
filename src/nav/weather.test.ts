import { describe, expect, it } from 'vitest';
import { weatherAt, type Weather } from './weather';

const fallback: Weather = { windDir: 0, windSpeed: 0, temp: 15, qnh: 1013 };

describe('weatherAt', () => {
  it('uses the fallback when there are no samples', () => {
    expect(weatherAt([], 10, 3000, fallback)).toEqual(fallback);
  });
  it('holds the nearest value beyond the ends and interpolates in between', () => {
    const samples = [
      { at: 0, altitude: 3000, qnh: 1010 },
      { at: 20, altitude: 3000, qnh: 1020 },
    ];
    expect(weatherAt(samples, -5, 3000, fallback).qnh).toBe(1010);
    expect(weatherAt(samples, 5, 3000, fallback).qnh).toBeCloseTo(1012.5);
    expect(weatherAt(samples, 30, 3000, fallback).qnh).toBe(1020);
  });
  it('interpolates wind as a vector, across north', () => {
    const samples = [
      { at: 0, altitude: 3000, wind: { dir: 350, speed: 10 } },
      { at: 10, altitude: 3000, wind: { dir: 10, speed: 10 } },
    ];
    const w = weatherAt(samples, 5, 3000, fallback);
    expect(w.windDir).toBeCloseTo(0, 5);
    expect(w.windSpeed).toBeCloseTo(10 * Math.cos((10 * Math.PI) / 180), 5);
  });
  it('adjusts temperature for altitude with the ISA lapse rate', () => {
    const samples = [{ at: 0, altitude: 3000, temp: 17 }];
    expect(weatherAt(samples, 0, 3000, fallback).temp).toBeCloseTo(17);
    expect(weatherAt(samples, 0, 5000, fallback).temp).toBeCloseTo(17 - 3.96);
  });
  it('takes each value from its own samples', () => {
    const samples = [
      { at: 0, altitude: 2000, temp: 20 },
      { at: 10, altitude: 2000, wind: { dir: 90, speed: 15 } },
    ];
    const w = weatherAt(samples, 10, 2000, fallback);
    expect(w.temp).toBeCloseTo(20);
    expect(w.windDir).toBe(90);
    expect(w.qnh).toBe(1013);
  });
});
