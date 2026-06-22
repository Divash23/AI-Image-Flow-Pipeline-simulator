import { getDefectTextColor, getLabelLineWidth } from './defectColors';
import { ImageResultLabel } from '../types/imageResult.interface';

interface DrawOptions {
  /** Label currently being hovered/selected - will be highlighted */
  highlightedLabelId?: number;
  /** Optional in-memory label text box positions (image-space) */
  labelPositionOverrides?: Record<number, { x: number; y: number }>;
}

export interface LabelTextHitbox {
  labelId: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Draws AI detection labels on canvas with visual state support.
 */
export function drawLabelsOnCanvas(
  ctx: CanvasRenderingContext2D,
  labels: ImageResultLabel[],
  isLabelVisible: boolean,
  options: DrawOptions = {}
): LabelTextHitbox[] {
  if (!isLabelVisible || !labels.length) {
    return [];
  }

  const { highlightedLabelId, labelPositionOverrides } = options;
  const labelTextHitboxes: LabelTextHitbox[] = [];

  labels.forEach(label => {
    const coords = label.xy;
    if (!coords || coords.length < 3) {
      return;
    }

    // Determine visual style based on override status
    const overrideStatus = label.overrideStatus || 'none';
    const isClonedLabel = label.originalLabelId != null;
    const isClonedDismissed = isClonedLabel && label.label === 'Ok';
    const isClonedReclassified = isClonedLabel && label.label !== 'Ok';

    const effectiveStatus =
      overrideStatus !== 'none'
        ? overrideStatus
        : isClonedDismissed
          ? 'dismissed'
          : isClonedReclassified
            ? 'reclassified'
            : 'none';

    const displayLabel =
      effectiveStatus === 'reclassified' && label.manualLabel
        ? label.manualLabel
        : label.label;
    const isHighlighted = label.id === highlightedLabelId;

    let strokeColor: string;
    let lineWidth: number;
    let lineDash: number[];

    switch (effectiveStatus) {
      case 'dismissed':
        strokeColor = '#9E9E9E';
        lineWidth = getLabelLineWidth();
        lineDash = [8, 4];
        break;
      case 'reclassified':
        strokeColor = getDefectTextColor(displayLabel);
        lineWidth = getLabelLineWidth();
        lineDash = [];
        break;
      default:
        strokeColor = getDefectTextColor(label.label);
        lineWidth = getLabelLineWidth();
        lineDash = [];
    }

    if (isHighlighted) {
      lineWidth = lineWidth + 1;
    }

    // Draw shape — sharp corners
    if (coords[0] === 2) {
      const [, x, y, w, h] = coords;
      ctx.beginPath();
      ctx.rect(x, y, w, h);
    } else if (coords[0] === 7) {
      ctx.beginPath();
      ctx.moveTo(coords[1], coords[2]);
      for (let i = 3; i < coords.length; i += 2) {
        ctx.lineTo(coords[i], coords[i + 1]);
      }
      ctx.closePath();
    }

    // Stroke only — no fill, so bbox is fully transparent inside
    ctx.setLineDash(lineDash);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw label
    const labelTextHitbox = drawLabelText(
      ctx,
      label,
      displayLabel,
      effectiveStatus,
      coords,
      strokeColor,
      isHighlighted,
      lineWidth,
      labelPositionOverrides?.[label.id]
    );

    if (labelTextHitbox) {
      labelTextHitboxes.push(labelTextHitbox);
    }
  });

  return labelTextHitboxes;
}

/**
 * Draws a simple opaque label rectangle aligned with the outside
 * of the bounding box left border.
 */
function drawLabelText(
  ctx: CanvasRenderingContext2D,
  label: ImageResultLabel,
  displayLabel: string,
  effectiveStatus: string,
  coords: number[],
  strokeColor: string,
  isHighlighted: boolean,
  bboxLineWidth: number,
  positionOverride?: { x: number; y: number }
): LabelTextHitbox | null {
  // Scale-independent sizing
  const transform = ctx.getTransform();
  const scale = Math.max(0.0001, Math.hypot(transform.a, transform.b));

  const fontSize = 12 / scale;
  const paddingH = 8 / scale;
  const paddingV = 4 / scale;

  // Prepare text
  let text = displayLabel;
  if (effectiveStatus === 'dismissed') {
    text += '  Dismissed';
  } else if (effectiveStatus === 'reclassified') {
    text += '  Manual';
  }

  ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const labelWidth = textWidth + paddingH * 2;
  const labelHeight = fontSize + paddingV * 2;

  // Compute bounding box extents
  let minX: number, minY: number, maxY: number;

  if (coords[0] === 2) {
    const [, x, y, _w, h] = coords;
    minX = x;
    minY = y;
    maxY = y + h;
  } else if (coords[0] === 7) {
    minX = coords[1];
    minY = coords[2];
    maxY = coords[2];
    for (let i = 3; i < coords.length; i += 2) {
      minX = Math.min(minX, coords[i]);
      minY = Math.min(minY, coords[i + 1]);
      maxY = Math.max(maxY, coords[i + 1]);
    }
  } else {
    return null;
  }

  // Align label left edge with the OUTSIDE of the bbox stroke.
  // Canvas strokes are centered on the path, so the outer edge
  // sits half a stroke-width to the left of the path coordinate.
  const halfStroke = bboxLineWidth / 2;
  let bgX = minX - halfStroke;

  // Check screen-space room above the bbox top edge
  const screenMinY = transform.b * minX + transform.d * minY + transform.f;
  const labelHeightScreen = labelHeight * scale;

  let bgY: number;
  if (screenMinY - labelHeightScreen >= 2) {
    bgY = minY - halfStroke - labelHeight; // directly above bbox outer edge
  } else {
    bgY = maxY + halfStroke; // directly below bbox outer edge
  }

  if (positionOverride) {
    bgX = positionOverride.x;
    bgY = positionOverride.y;
  }

  // Draw simple opaque rectangle — no curves, no fillet
  ctx.beginPath();
  ctx.rect(bgX, bgY, labelWidth, labelHeight);

  // Fill 100% opaque
  ctx.fillStyle = strokeColor;
  ctx.fill();

  // Highlighted: subtle white outline
  if (isHighlighted) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1.5 / scale;
    ctx.stroke();
  }

  // Draw text
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  const textX = bgX + paddingH;
  const textY = bgY + labelHeight / 2;
  ctx.fillText(text, textX, textY);

  // Strikethrough for dismissed labels
  if (effectiveStatus === 'dismissed') {
    const labelNameWidth = ctx.measureText(displayLabel).width;
    ctx.beginPath();
    ctx.moveTo(textX, textY);
    ctx.lineTo(textX + labelNameWidth, textY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1 / scale;
    ctx.stroke();
  }

  ctx.textBaseline = 'alphabetic';
  return {
    labelId: label.id,
    x: bgX,
    y: bgY,
    width: labelWidth,
    height: labelHeight,
  };
}
