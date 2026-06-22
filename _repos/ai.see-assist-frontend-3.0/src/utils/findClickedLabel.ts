import { ImageResultLabel } from '../types/imageResult.interface';
import { isPointInShape } from './pointInPolygon';

/**
 * Finds the AI detection label that was clicked.
 * Returns the topmost (last in array) label if multiple overlap.
 * @param x - Click x coordinate (image space)
 * @param y - Click y coordinate (image space)
 * @param labels - Array of AI detection labels
 * @returns The clicked label or null
 */
export function findClickedLabel(
  x: number,
  y: number,
  labels: ImageResultLabel[]
): ImageResultLabel | null {
  // Iterate in reverse to get topmost (last rendered) label first
  for (let i = labels.length - 1; i >= 0; i--) {
    const label = labels[i];
    if (isPointInShape(x, y, label.xy)) {
      return label;
    }
  }
  return null;
}
