import process from 'node:process';
import { setTimeout } from 'node:timers';

export default {
  async fetch(request) {
    if (request.url.endsWith('/episodes/123')) {
      process.parentPort.postMessage({ type: 'test-fetch-started' });
      setTimeout(() => {
        process.parentPort.postMessage({
          type: 'test-signal-state',
          aborted: request.signal.aborted,
        });
      }, 250);

      await new Promise((_resolve, reject) => {
        const abort = () => {
          process.parentPort.postMessage({ type: 'test-abort-observed' });
          reject(
            new globalThis.DOMException(
              'The request was aborted.',
              'AbortError',
            ),
          );
        };

        if (request.signal.aborted) {
          abort();
          return;
        }

        request.signal.addEventListener('abort', abort, { once: true });
      });
    }

    return new globalThis.Response('{"ok":true}', { status: 200 });
  },
};
