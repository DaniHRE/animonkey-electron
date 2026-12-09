/* global process, DOMException, Response */

import { writeFileSync } from 'node:fs';
import path from 'node:path';

export default {
  fetch(request) {
    if (request.url.endsWith('/episodes/123')) {
      return new Promise((_resolve, reject) => {
        const onAbort = () => {
          writeFileSync(
            path.join(process.env.TEMP ?? '', 'anivexa-abort-observed'),
            'aborted',
            'utf8',
          );
          reject(new DOMException('The request was aborted.', 'AbortError'));
        };

        if (request.signal.aborted) {
          onAbort();
          return;
        }
        request.signal.addEventListener('abort', onAbort, { once: true });
      });
    }

    return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
  },
};
