/* global document, requestAnimationFrame, setTimeout, window */

import { createASSRenderer } from '../../../src/lib/player/ass-renderer.ts';

const result = {
  canvasReady: false,
  videoWidth: 0,
  videoHeight: 0,
  trackFailed: false,
  canRenderAss: false,
  canRenderSsa: false,
  rejectsVtt: false,
  whitePixels: 0,
  redPixels: 0,
};
window.__assCaptionResult = result;

void (async () => {
  try {
    const video = document.querySelector('video');
    const source = document.createElement('canvas');
    source.width = 640;
    source.height = 360;
    const sourceContext = source.getContext('2d');
    const drawVideoFrame = () => {
      sourceContext.fillStyle = '#000';
      sourceContext.fillRect(0, 0, 640, 360);
      requestAnimationFrame(drawVideoFrame);
    };
    drawVideoFrame();
    video.srcObject = source.captureStream(24);
    await video.play();

    const track = {
      src: 'animonkey-media://subtitle/smoke.ass',
      readyState: 2,
      dispatchEvent() {
        result.trackFailed = true;
      },
    };
    const renderer = createASSRenderer();
    result.canRenderAss = renderer.canRender(track, video);
    result.canRenderSsa = renderer.canRender(
      { ...track, src: 'animonkey-media://subtitle/smoke.ssa', type: 'ssa' },
      video,
    );
    result.rejectsVtt = !renderer.canRender(
      { ...track, src: 'animonkey-media://subtitle/smoke.vtt', type: 'vtt' },
      video,
    );
    renderer.config = { ...renderer.config, offscreenRender: false };
    renderer.changeTrack(track);
    renderer.attach(video);

    await new Promise((resolve) => setTimeout(resolve, 4_000));
    const captionCanvas = document.querySelector('.JASSUB canvas');
    result.canvasReady = Boolean(captionCanvas);
    result.videoWidth = video.videoWidth;
    result.videoHeight = video.videoHeight;
    const pixels = captionCanvas
      ?.getContext('2d')
      ?.getImageData(0, 0, captionCanvas.width, captionCanvas.height).data;
    if (pixels) {
      for (let offset = 0; offset < pixels.length; offset += 4) {
        const red = pixels[offset];
        const green = pixels[offset + 1];
        const blue = pixels[offset + 2];
        const alpha = pixels[offset + 3];
        if (alpha > 0 && red > 220 && green > 220 && blue > 220)
          result.whitePixels += 1;
        if (alpha > 0 && red > 150 && green < 100 && blue < 100)
          result.redPixels += 1;
      }
    }
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
})();
