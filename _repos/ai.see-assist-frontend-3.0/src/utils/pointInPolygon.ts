/**
 * Determines if a point is inside a polygon using ray casting algorithm.
 * @param x - Point x coordinate (image space)
 * @param y - Point y coordinate (image space)
 * @param polygon - Array of coordinates [x1, y1, x2, y2, ...] (without type prefix)
 * @returns true if point is inside polygon
 */
export function isPointInPolygon(
  x: number,
  y: number,
  polygon: number[]
): boolean {
  let inside = false;
  const n = polygon.length / 2;

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i * 2];
    const yi = polygon[i * 2 + 1];
    const xj = polygon[j * 2];
    const yj = polygon[j * 2 + 1];

    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Determines if a point is inside a rectangle.
 * @param x - Point x coordinate (image space)
 * @param y - Point y coordinate (image space)
 * @param rect - Rectangle as [x, y, width, height] (without type prefix)
 * @returns true if point is inside rectangle
 */
export function isPointInRect(x: number, y: number, rect: number[]): boolean {
  const [rx, ry, rw, rh] = rect;
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
}

/**
 * Determines if a point is inside a shape based on the xy coordinate format.
 * @param x - Point x coordinate (image space)
 * @param y - Point y coordinate (image space)
 * @param xy - Shape coordinates with type prefix [type, ...coords]
 * @returns true if point is inside shape
 */
export function isPointInShape(x: number, y: number, xy: number[]): boolean {
  if (!xy || xy.length < 3) {
    return false;
  }

  const type = xy[0];
  const coords = xy.slice(1);

  if (type === 2) {
    // Rectangle: [2, x, y, width, height]
    return isPointInRect(x, y, coords);
  } else if (type === 7) {
    // Polygon: [7, x1, y1, x2, y2, ...]
    return isPointInPolygon(x, y, coords);
  }

  return false;
}
