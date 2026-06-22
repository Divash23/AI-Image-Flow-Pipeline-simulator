export interface CanvasDimensions {
  width: number;
  height: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

/**
 * Calculates the canvas dimensions to fit an image within a container
 * while maintaining aspect ratio (contain mode).
 *
 * The canvas buffer always matches the container size so it fills the
 * available space. The image is scaled to fit entirely within and
 * centered via offsetX/offsetY.
 *
 * @param img - The image element to calculate dimensions for
 * @param container - The container element to fit the image into
 * @param isFullscreen - Whether the canvas is in fullscreen mode
 * @returns The calculated width, height, scale factor, and centering offsets
 */
export function calculateCanvasDimensions(
  img: HTMLImageElement,
  container: HTMLElement,
  isFullscreen: boolean
): CanvasDimensions {
  if (isFullscreen) {
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;
    const scale = Math.min(windowWidth / img.width, windowHeight / img.height);
    const scaledWidth = img.width * scale;
    const scaledHeight = img.height * scale;

    return {
      width: windowWidth,
      height: windowHeight,
      scale,
      offsetX: (windowWidth - scaledWidth) / 2,
      offsetY: (windowHeight - scaledHeight) / 2,
    };
  } else {
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;

    if (containerWidth <= 0 || containerHeight <= 0) {
      // Container not laid out yet — fallback to width-only
      const scale = containerWidth / img.width;
      return {
        width: containerWidth,
        height: img.height * scale,
        scale,
        offsetX: 0,
        offsetY: 0,
      };
    }

    // Contain: scale to fit entirely within container
    const scale = Math.min(
      containerWidth / img.width,
      containerHeight / img.height
    );
    const scaledWidth = img.width * scale;
    const scaledHeight = img.height * scale;

    return {
      width: containerWidth,
      height: containerHeight,
      scale,
      offsetX: (containerWidth - scaledWidth) / 2,
      offsetY: (containerHeight - scaledHeight) / 2,
    };
  }
}
