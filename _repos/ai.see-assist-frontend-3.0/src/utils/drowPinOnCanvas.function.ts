export const drawPinOnCanvas = (
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isFullScreen: boolean
) => {
  if (isFullScreen) {
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;

  // Adjust the pin size based on the scale
  const pinSize = 10 * scaleX;
  const pinHeight = 18 * scaleX;

  ctx.save();

  // Determine the color based on hover status
  ctx.fillStyle = '#0090D4';
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2 * scaleX;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y);
  ctx.arc(x, y - pinHeight, pinSize, 0, Math.PI, true);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
};
