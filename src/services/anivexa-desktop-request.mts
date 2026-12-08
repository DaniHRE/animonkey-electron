import type {
  AnivexaBridge,
  AnivexaDesktopRequest,
  AnivexaDesktopResponse,
} from '../types/anivexa.ts';

type AnivexaRequestBridge = Pick<AnivexaBridge, 'request' | 'cancel'>;

function desktopRequest(path: string): AnivexaDesktopRequest {
  const url = new URL(path, 'http://anivexa.internal');
  const episodeMatch = /^\/episodes\/(\d+)$/.exec(url.pathname);
  if (episodeMatch) return { kind: 'episodes', animeId: episodeMatch[1] };

  const watchMatch = /^\/watch\/([^/]+)\/(\d+)\/(sub|dub)\/([^/]+)$/.exec(
    url.pathname,
  );
  if (!watchMatch) throw new Error('Rota Anivexa inválida.');
  let provider: string;
  let episodeId: string;
  try {
    provider = decodeURIComponent(watchMatch[1]);
    episodeId = decodeURIComponent(watchMatch[4]);
  } catch {
    throw new Error('Rota Anivexa inválida.');
  }
  return {
    kind: 'watch',
    provider,
    animeId: watchMatch[2],
    audio: watchMatch[3] as 'sub' | 'dub',
    episodeId,
  };
}

export async function requestAnivexaDesktop(
  bridge: AnivexaRequestBridge,
  path: string,
  signal: AbortSignal,
  createRequestId: () => string = () => crypto.randomUUID(),
): Promise<AnivexaDesktopResponse> {
  if (signal.aborted) throw signal.reason;

  const requestId = createRequestId();
  let abortHandler: (() => void) | undefined;
  const abortPromise = new Promise<never>((_resolve, reject) => {
    abortHandler = () => {
      bridge.cancel(requestId);
      reject(signal.reason);
    };
    signal.addEventListener('abort', abortHandler, { once: true });
  });
  try {
    return await Promise.race([
      bridge.request(desktopRequest(path), requestId),
      abortPromise,
    ]);
  } finally {
    if (abortHandler) signal.removeEventListener('abort', abortHandler);
  }
}
