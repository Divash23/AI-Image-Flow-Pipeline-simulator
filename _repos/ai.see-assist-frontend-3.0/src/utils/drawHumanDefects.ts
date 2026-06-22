import { UpdateManualLabel } from '../types/updateInspection.interface';

export interface DrawHumanDefectsOptions {
  getDefectBackgroundColor?: (type: string) => string;
  getDefectTextColor?: (type: string) => string;
  hoveredDefect?: UpdateManualLabel | null;
  innerPointSize?: number;
  outerPointSize?: number;
}

const DEFAULT_INNER_POINT_SIZE = 25;
const DEFAULT_OUTER_POINT_SIZE = 60;
const DEFAULT_COLOR = '#FF4081';

/**
 * Draws human defect markers (circles) on a canvas context.
 * Each defect is drawn at its (x, y) position with the configured color.
 * Optionally displays a label for hovered defects.
 */
export function drawHumanDefects(
  ctx: CanvasRenderingContext2D,
  defects: UpdateManualLabel[],
  options: DrawHumanDefectsOptions = {}
): void {
  const {
    getDefectBackgroundColor,
    getDefectTextColor,
    hoveredDefect,
    innerPointSize = DEFAULT_INNER_POINT_SIZE,
    outerPointSize = DEFAULT_OUTER_POINT_SIZE,
  } = options;

  defects.forEach(defect => {
    const defectType = defect.defectPoint.defectClass;

    // Determine color using provided function or fall back to text color function
    const pointColor = getDefectBackgroundColor
      ? getDefectBackgroundColor(defectType)
      : getDefectTextColor
        ? getDefectTextColor(defectType)
        : DEFAULT_COLOR;

    const bgColor = `${pointColor}50`;

    // Draw outer circle (background)
    ctx.beginPath();
    ctx.arc(
      defect.defectPoint.x,
      defect.defectPoint.y,
      outerPointSize,
      0,
      2 * Math.PI
    );
    ctx.fillStyle = bgColor;
    ctx.fill();

    // Draw inner circle (main point)
    ctx.beginPath();
    ctx.arc(
      defect.defectPoint.x,
      defect.defectPoint.y,
      innerPointSize,
      0,
      2 * Math.PI
    );
    ctx.fillStyle = pointColor;
    ctx.fill();

    // Draw hover label if this defect is hovered
    if (
      hoveredDefect &&
      hoveredDefect.defectPoint.x === defect.defectPoint.x &&
      hoveredDefect.defectPoint.y === defect.defectPoint.y
    ) {
      drawHoverLabel(
        ctx,
        defect,
        defectType,
        pointColor,
        bgColor,
        outerPointSize
      );
    }
  });
}

/**
 * Draws a hover label above a defect point
 */
function drawHoverLabel(
  ctx: CanvasRenderingContext2D,
  defect: UpdateManualLabel,
  defectType: string,
  pointColor: string,
  bgColor: string,
  outerPointSize: number
): void {
  const fontSize = 36;
  ctx.font = `${fontSize}px Arial`;

  const textMetrics = ctx.measureText(defectType);
  const padding = 10;
  const labelWidth = textMetrics.width + padding * 2;
  const labelHeight = fontSize + padding * 2;

  const labelX = defect.defectPoint.x - labelWidth / 2;
  const labelY = defect.defectPoint.y - outerPointSize * 2 - labelHeight;

  // Draw rounded rectangle background
  const radius = 8;
  ctx.beginPath();
  ctx.moveTo(labelX + radius, labelY);
  ctx.lineTo(labelX + labelWidth - radius, labelY);
  ctx.quadraticCurveTo(
    labelX + labelWidth,
    labelY,
    labelX + labelWidth,
    labelY + radius
  );
  ctx.lineTo(labelX + labelWidth, labelY + labelHeight - radius);
  ctx.quadraticCurveTo(
    labelX + labelWidth,
    labelY + labelHeight,
    labelX + labelWidth - radius,
    labelY + labelHeight
  );
  ctx.lineTo(labelX + radius, labelY + labelHeight);
  ctx.quadraticCurveTo(
    labelX,
    labelY + labelHeight,
    labelX,
    labelY + labelHeight - radius
  );
  ctx.lineTo(labelX, labelY + radius);
  ctx.quadraticCurveTo(labelX, labelY, labelX + radius, labelY);
  ctx.closePath();

  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.strokeStyle = pointColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Draw text
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(
    defectType,
    labelX + padding,
    labelY + labelHeight - padding * 1.2
  );
}
