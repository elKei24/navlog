import { describe, expect, it } from 'vitest';
import { callsign, defaultCallsign, departureName, destinationName } from './endpoints';
import { newAircraft, newNavlog, newWaypoint } from './factory';

const route = () =>
  newNavlog({ waypoints: [newWaypoint({ name: 'LECH' }), newWaypoint({ name: 'LEMD' })] });

describe('departure and destination', () => {
  it('fall back to the ends of the route', () => {
    expect(departureName(route())).toBe('LECH');
    expect(destinationName(route())).toBe('LEMD');
  });

  it('use the fields when set', () => {
    const n = { ...route(), departure: 'LEVC', destination: 'LEBL' };
    expect(departureName(n)).toBe('LEVC');
    expect(destinationName(n)).toBe('LEBL');
  });

  it('are empty without a route', () => {
    expect(departureName(newNavlog())).toBe('');
    expect(destinationName(newNavlog())).toBe('');
  });
});

describe('callsign', () => {
  const plane = newAircraft({ registration: 'EC-ABC', callsign: 'CLUB 12' });

  it('is the navlog field when set', () => {
    expect(callsign(newNavlog({ callsign: 'TRAINER 1' }), plane)).toBe('TRAINER 1');
  });

  it("falls back to the aircraft's call sign, else its registration", () => {
    expect(callsign(newNavlog(), plane)).toBe('CLUB 12');
    expect(callsign(newNavlog(), { ...plane, callsign: '' })).toBe('EC-ABC');
    expect(defaultCallsign({ ...plane, callsign: '' })).toBe('EC-ABC');
  });

  it('is empty without an aircraft', () => {
    expect(callsign(newNavlog(), undefined)).toBe('');
    expect(defaultCallsign(undefined)).toBe('');
  });
});
