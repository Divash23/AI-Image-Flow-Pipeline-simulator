import {
  isPointInPolygon,
  isPointInRect,
  isPointInShape,
} from '../pointInPolygon';

describe('isPointInRect', () => {
  it('returns true for point inside rectangle', () => {
    expect(isPointInRect(50, 50, [0, 0, 100, 100])).toBe(true);
  });

  it('returns false for point outside rectangle', () => {
    expect(isPointInRect(150, 50, [0, 0, 100, 100])).toBe(false);
  });

  it('returns true for point on edge', () => {
    expect(isPointInRect(0, 50, [0, 0, 100, 100])).toBe(true);
    expect(isPointInRect(100, 50, [0, 0, 100, 100])).toBe(true);
  });
});

describe('isPointInPolygon', () => {
  const triangle = [0, 0, 100, 0, 50, 100]; // Triangle

  it('returns true for point inside triangle', () => {
    expect(isPointInPolygon(50, 50, triangle)).toBe(true);
  });

  it('returns false for point outside triangle', () => {
    expect(isPointInPolygon(0, 100, triangle)).toBe(false);
  });

  it('handles complex polygons', () => {
    const pentagon = [50, 0, 100, 38, 81, 100, 19, 100, 0, 38];
    expect(isPointInPolygon(50, 50, pentagon)).toBe(true);
    expect(isPointInPolygon(0, 0, pentagon)).toBe(false);
  });
});

describe('isPointInShape', () => {
  it('handles rectangle format (type 2)', () => {
    expect(isPointInShape(50, 50, [2, 0, 0, 100, 100])).toBe(true);
    expect(isPointInShape(150, 50, [2, 0, 0, 100, 100])).toBe(false);
  });

  it('handles polygon format (type 7)', () => {
    expect(isPointInShape(50, 50, [7, 0, 0, 100, 0, 50, 100])).toBe(true);
  });

  it('returns false for invalid input', () => {
    expect(isPointInShape(50, 50, [])).toBe(false);
    expect(isPointInShape(50, 50, [1])).toBe(false);
  });
});
