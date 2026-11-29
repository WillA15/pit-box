import { describe, it, expect } from 'vitest';
import { ordinal, updatedLabel } from '../../src/lib/format.js';

describe('ordinal', () => {
  it('uses st / nd / rd / th', () => {
    expect([1, 2, 3, 4, 12, 21, 22, 23, 101].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '12th', '21st', '22nd', '23rd', '101st']);
  });
  it('uses th for the teens', () => {
    expect([11, 12, 13, 111].map(ordinal)).toEqual(['11th', '12th', '13th', '111th']);
  });
});

describe('updatedLabel', () => {
  const now = new Date(2026, 10, 29, 18, 0);
  it('shows just the time for today', () => {
    expect(updatedLabel(new Date(2026, 10, 29, 17, 13).toISOString(), now, 'en-US')).toBe('Updated 5:13 PM');
  });
  it('adds the date for an earlier day, and the year for an earlier year', () => {
    expect(updatedLabel(new Date(2026, 10, 28, 9, 5).toISOString(), now, 'en-US')).toBe('Updated Nov 28, 9:05 AM');
    expect(updatedLabel(new Date(2025, 11, 7, 9, 5).toISOString(), now, 'en-US')).toBe('Updated Dec 7, 2025, 9:05 AM');
  });
  it('falls back when the time is missing or broken', () => {
    expect(updatedLabel('nope', now)).toBe('Updated recently');
  });
});
