/* global document, requestAnimationFrame, setInterval, clearInterval, setTimeout, window */

import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { MediaPlayer, MediaProvider, Track } from '@vidstack/react';
import { createASSRenderer } from '../../../src/lib/player/ass-renderer.ts';
import '@vidstack/react/player/styles/default/theme.css';
import '@vidstack/react/player/styles/default/layouts/video.css';

const result = { done: false };
window.__assCaptionTrackResult = result;

const videoSource = document.createElement('canvas');
videoSource.width = 640;
videoSource.height = 360;
const videoContext = videoSource.getContext('2d');
const drawVideoFrame = () => {
  videoContext.fillStyle = '#000';
  videoContext.fillRect(0, 0, videoSource.width, videoSource.height);
  requestAnimationFrame(drawVideoFrame);
};
drawVideoFrame();
const videoStream = videoSource.captureStream(24);

function CaptionTrackSmoke() {
  const playerRef = useRef(null);

  useEffect(() => {
    const player = playerRef.current;
    const video = document.querySelector('video');
    if (!player || !video) {
      result.failure = 'player-video-missing';
      result.done = true;
      return;
    }

    const renderer = createASSRenderer();
    player.textRenderers.add(renderer);

    video.muted = true;

    const poll = setInterval(() => {
      const track = player.textTracks.selected;
      const canvas = document.querySelector('.JASSUB canvas');
      const bounds = canvas?.getBoundingClientRect();
      const videoBounds = video.getBoundingClientRect();
      result.selectedLabel = track?.label ?? null;
      result.selectedMode = track?.mode ?? null;
      result.trackReadyState = track?.readyState ?? null;
      result.trackType = track?.type ?? null;
      result.activeCueCount = track?.activeCues.length ?? 0;
      result.currentTime = video.currentTime;
      result.videoWidth = video.videoWidth;
      result.videoHeight = video.videoHeight;
      result.canvasExists = Boolean(canvas);
      result.canvasWidth = bounds?.width ?? 0;
      result.canvasHeight = bounds?.height ?? 0;
      result.canvasAligned = Boolean(
        bounds &&
        Math.abs(bounds.left - videoBounds.left) <= 1 &&
        Math.abs(bounds.top - videoBounds.top) <= 1 &&
        Math.abs(bounds.width - videoBounds.width) <= 1 &&
        Math.abs(bounds.height - videoBounds.height) <= 1,
      );
      if (canvas) {
        const pixels = canvas
          .getContext('2d')
          ?.getImageData(0, 0, canvas.width, canvas.height).data;
        let whitePixels = 0;
        let redPixels = 0;
        if (pixels) {
          for (let offset = 0; offset < pixels.length; offset += 4) {
            const red = pixels[offset];
            const green = pixels[offset + 1];
            const blue = pixels[offset + 2];
            const alpha = pixels[offset + 3];
            if (alpha > 0 && red > 220 && green > 220 && blue > 220)
              whitePixels += 1;
            if (alpha > 0 && red > 150 && green < 100 && blue < 100)
              redPixels += 1;
          }
        }
        result.whitePixels = whitePixels;
        result.redPixels = redPixels;
      }
    }, 50);

    setTimeout(() => {
      clearInterval(poll);
      result.done = true;
    }, 6_000);

    return () => {
      clearInterval(poll);
      player.textRenderers.remove(renderer);
    };
  }, []);

  return React.createElement(
    MediaPlayer,
    {
      ref: playerRef,
      className: 'vidstack-player',
      src: { src: videoStream, type: 'video/object' },
      autoPlay: true,
      muted: true,
      playsInline: true,
      preload: 'none',
    },
    React.createElement(
      MediaProvider,
      null,
      React.createElement(Track, {
        src: 'animonkey-media://subtitle/smoke.ass',
        type: 'ass',
        kind: 'captions',
        label: 'PT-BR · ASS',
        lang: 'pt-br',
        default: true,
      }),
    ),
  );
}

createRoot(document.querySelector('#stage')).render(
  React.createElement(CaptionTrackSmoke),
);
