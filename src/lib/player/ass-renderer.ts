import { LibASSTextRenderer } from '@vidstack/react';
import assDefaultFontUrl from 'jassub/dist/default.woff2?url';
import assLegacyWasmUrl from 'jassub/dist/jassub-worker.wasm.js?url';
import assModernWasmUrl from 'jassub/dist/jassub-worker-modern.wasm?url';
import assWasmUrl from 'jassub/dist/jassub-worker.wasm?url';
import assWorkerUrl from 'jassub/dist/jassub-worker.js?url';

type LibASSModuleLoader = ConstructorParameters<typeof LibASSTextRenderer>[0];
type LibASSModule = Awaited<ReturnType<LibASSModuleLoader>>;
type LibASSConstructor = LibASSModule['default'];
type LibASSConfig = NonNullable<ConstructorParameters<LibASSConstructor>[0]>;

async function loadJASSUB(): Promise<LibASSModule> {
  const { default: JASSUB } = await import('jassub');
  const CompatibleJASSUB = class extends JASSUB {
    readonly #video: HTMLVideoElement;

    constructor(config?: LibASSConfig) {
      if (!config?.subUrl)
        throw new Error('The ASS renderer requires a subtitle track URL.');
      const video = config.video;
      super({
        ...config,
        video,
        workerUrl: assWorkerUrl,
        wasmUrl: assWasmUrl,
        legacyWasmUrl: assLegacyWasmUrl,
        modernWasmUrl: assModernWasmUrl,
        availableFonts: {
          'liberation sans': assDefaultFontUrl,
          ...config.availableFonts,
        },
        useLocalFonts: false,
      });
      this.#video = video;

      // Vidstack's media provider is a flex container. JASSUB inserts this
      // wrapper after the video; leaving it in the flex flow moves the canvas
      // outside the video surface. Keep it as an overlay in the provider.
      const canvasLayer = this._canvas.parentElement;
      if (canvasLayer && video.parentElement) {
        canvasLayer.style.position = 'absolute';
        canvasLayer.style.inset = '0';
        canvasLayer.style.width = '100%';
        canvasLayer.style.height = '100%';
        canvasLayer.style.pointerEvents = 'none';
        this.resize();
      }
    }

    setCurrentTime(time: number): void;
    setCurrentTime(
      isPaused?: boolean,
      currentTime?: number,
      rate?: number,
    ): void;
    override setCurrentTime(
      value?: number | boolean,
      currentTime?: number,
      rate?: number,
    ): void {
      if (typeof value === 'number') {
        super.setCurrentTime(this.#video.paused, value, rate);
        return;
      }
      super.setCurrentTime(value, currentTime, rate);
    }
  };

  // Vidstack's instance types still describe JASSUB's pre-2.0 runtime contract.
  // This adapter keeps the old track/event methods and maps time to its old signature.
  return { default: CompatibleJASSUB as unknown as LibASSConstructor };
}

export function createASSRenderer(): LibASSTextRenderer {
  return new LibASSTextRenderer(loadJASSUB, {
    availableFonts: { 'liberation sans': assDefaultFontUrl },
    fallbackFont: 'liberation sans',
    useLocalFonts: false,
    // Keep the subtitle canvas on the DOM thread so Electron composites it
    // with Vidstack's video surface.
    offscreenRender: false,
  });
}
