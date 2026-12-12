import { describe, expect, it } from 'vitest';
import { changeTime, requiredRate } from './vertical';

describe('requiredRate', () => {
  it('is the altitude change over the time, unsigned', () => {
    expect(requiredRate(2000, 4)).toBe(500);
    expect(requiredRate(-1500, 2)).toBe(750);
  });
  it('is zero on a level leg and infinite without time', () => {
    expect(requiredRate(0, 0)).toBe(0);
    expect(requiredRate(0, 5)).toBe(0);
    expect(requiredRate(1000, 0)).toBe(Infinity);
  });
});

describe('changeTime', () => {
  it('is the altitude change over the rate, unsigned', () => {
    expect(changeTime(2000, 500)).toBe(4);
    expect(changeTime(-1500, 750)).toBe(2);
  });
  it('is zero without a change and infinite without a rate', () => {
    expect(changeTime(0, 0)).toBe(0);
    expect(changeTime(1000, 0)).toBe(Infinity);
  });
});
