import { describe, expect, it } from 'vitest';
import { PRINT_LAYOUTS, printLayout } from './layouts';

describe('print layouts', () => {
  it('have unique ids', () => {
    const ids = PRINT_LAYOUTS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('are found by id', () => {
    expect(printLayout('kneeboard').id).toBe('kneeboard');
  });

  it('fall back to the first layout for an unknown or missing id', () => {
    expect(printLayout('gone')).toBe(PRINT_LAYOUTS[0]);
    expect(printLayout(null)).toBe(PRINT_LAYOUTS[0]);
  });
});
