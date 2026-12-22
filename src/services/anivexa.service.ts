import { getSubtitleFormat, normalizeSubtitleLanguage } from '@/lib/subtitle';
import type {
  AnimeEpisode,
  EpisodeServer,
  EpisodeServersProgress,
  EpisodeSources,
  EpisodeSubtitle,
  EpisodeTimestamp,
} from '@/types/player';
import type {
  AnivexaProviderId,
  AnivexaDesktopResponse,
} from '@/types/anivexa';
import {
  isAnivexaProviderId,
  isProviderFailureHttpStatus,
  ANIVEXA_PROVIDER_IDS,
} from '@/types/anivexa';
import { PROVIDER_FAILURE_REPORTING_PREFERENCE_KEY } from '@/lib/provider-failure-reporting';
import { getPreference } from '@/services/cache/local-db';
import { requestAnivexaDesktop } from './anivexa-desktop-request.mts';

const API_BASE = import.meta.env.DEV
  ? (import.meta.env.VITE_ANIVEXA_API_URL ?? '').replace(/\/$/, '')
  : '';
const DEFAULT_REQUEST_TIMEOUT_MS = 25_000;
const EPISODE_INDEX_TIMEOUT_MS = 120_000;
const EPISODE_INDEX_CACHE_TTL_MS = 2 * 60 * 1000;
const EPISODE_INDEX_CACHE_MAX_ENTRIES = 32;
const PROVIDER_PRIORITY: string[] = [...ANIVEXA_PROVIDER_IDS];

interface EpisodeIndexCacheEntry {
  index: EpisodeIndex;
  expiresAt: number;
}

interface PendingEpisodeIndex {
  controller: AbortController;
  consumers: number;
  promise: Promise<EpisodeIndex>;
}

const episodeIndexCache = new Map<string, EpisodeIndexCacheEntry>();
const pendingEpisodeIndexes = new Map<string, PendingEpisodeIndex>();

class AnivexaHttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(
      'O serviço de episódios está temporariamente indisponível. Tente novamente em instantes.',
    );
    this.name = 'AnivexaHttpError';
    this.status = status;
  }
}

interface ProviderEpisode {
  id?: string;
  number?: number | string;
  title?: string;
  description?: string;
  image?: string;
}
interface ProviderEntry {
  error?: string;
  episodes?: { sub?: ProviderEpisode[]; dub?: ProviderEpisode[] };
}
type EpisodeIndex = Record<string, ProviderEntry>;
interface StreamPayload {
  streams?: Array<{
    url?: string;
    type?: string;
    server?: string;
    isActive?: boolean;
    key?: string;
    playlist_key?: string;
    embed?: string;
    embedUrl?: string;
    subtitleType?: string;
    referer?: string;
    headers?: Record<string, string>;
    subtitles?: Array<Record<string, unknown>>;
    thumbnails_vtt?: string | null;
    intro?: unknown;
    outro?: unknown;
  }>;
  subtitles?: Array<Record<string, unknown>>;
  headers?: Record<string, string>;
  intro?: unknown;
  outro?: unknown;
}

async function requestDesktop(
  path: string,
  signal: AbortSignal,
): Promise<AnivexaDesktopResponse> {
  const bridge = window.animonkey?.anivexa;
  if (!bridge) throw new Error('A Anivexa local não está disponível.');
  return requestAnivexaDesktop(bridge, path, signal);
}

function inferRefererFromEmbed(
  embedUrl: string | undefined,
): string | undefined {
  if (!embedUrl) return undefined;
  try {
    const embed = new URL(embedUrl);
    if (
      embed.protocol === 'https:' &&
      (embed.hostname === 'flixcloud.cc' ||
        embed.hostname.endsWith('.flixcloud.cc'))
    )
      return 'https://flixcloud.cc/';
  } catch {
    // Invalid embed URLs are ignored; the player validates the URL separately.
  }
  return undefined;
}

async function getJson<T>(
  path: string,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
): Promise<T> {
  let response: Response;
  try {
    const requestSignal = signal
      ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
      : AbortSignal.timeout(timeoutMs);
    if (API_BASE) {
      response = await fetch(`${API_BASE}${path}`, {
        headers: { Accept: 'application/json' },
        signal: requestSignal,
      });
    } else {
      const local = await requestDesktop(path, requestSignal);
      response = new Response(local.body, {
        status: local.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  } catch (cause) {
    if (signal?.aborted) throw cause;
    if (cause instanceof DOMException && cause.name === 'TimeoutError')
      throw new Error(
        'A busca por episódios demorou demais. Tente novamente.',
        {
          cause,
        },
      );
    throw new Error(
      'Não foi possível conectar aos servidores de episódios. Verifique sua conexão e tente novamente.',
      { cause },
    );
  }

  if (!response.ok) {
    if (response.status === 404)
      throw new Error('Este episódio não está disponível no momento.');
    if (response.status >= 500) throw new AnivexaHttpError(response.status);
    throw new Error(
      'Não foi possível carregar este episódio. Tente outro servidor.',
    );
  }

  try {
    return (await response.json()) as T;
  } catch (cause) {
    throw new Error(
      'O serviço de episódios retornou uma resposta inválida. Tente novamente em instantes.',
      { cause },
    );
  }
}

function getEpisodeIndex(animeId: string, signal?: AbortSignal) {
  if (signal?.aborted) return Promise.reject(signal.reason);

  const cached = episodeIndexCache.get(animeId);
  if (cached && cached.expiresAt > Date.now()) {
    episodeIndexCache.delete(animeId);
    episodeIndexCache.set(animeId, cached);
    return Promise.resolve(cached.index);
  }
  if (cached) episodeIndexCache.delete(animeId);

  let pending = pendingEpisodeIndexes.get(animeId);
  if (!pending) {
    const controller = new AbortController();
    const promise = getJson<EpisodeIndex>(
      `/episodes/${encodeURIComponent(animeId)}`,
      controller.signal,
      EPISODE_INDEX_TIMEOUT_MS,
    );
    pending = { controller, consumers: 0, promise };
    pendingEpisodeIndexes.set(animeId, pending);
    const activeRequest = pending;
    void promise
      .then(
        (index) => {
          episodeIndexCache.delete(animeId);
          episodeIndexCache.set(animeId, {
            index,
            expiresAt: Date.now() + EPISODE_INDEX_CACHE_TTL_MS,
          });
          while (episodeIndexCache.size > EPISODE_INDEX_CACHE_MAX_ENTRIES) {
            const oldest = episodeIndexCache.keys().next().value;
            if (oldest === undefined) break;
            episodeIndexCache.delete(oldest);
          }
        },
        () => undefined,
      )
      .finally(() => {
        if (pendingEpisodeIndexes.get(animeId) === activeRequest) {
          pendingEpisodeIndexes.delete(animeId);
        }
      });
  }

  const activeRequest = pending;
  activeRequest.consumers += 1;
  return new Promise<EpisodeIndex>((resolve, reject) => {
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      signal?.removeEventListener('abort', onAbort);
      activeRequest.consumers -= 1;
      if (
        activeRequest.consumers === 0 &&
        pendingEpisodeIndexes.get(animeId) === activeRequest
      ) {
        activeRequest.controller.abort();
      }
    };
    const onAbort = () => {
      release();
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    activeRequest.promise.then(
      (index) => {
        if (released) return;
        release();
        resolve(index);
      },
      (error: unknown) => {
        if (released) return;
        release();
        reject(error);
      },
    );
  });
}

function queueProviderFailureReport(provider: string, status: number): void {
  if (!isAnivexaProviderId(provider) || !isProviderFailureHttpStatus(status))
    return;

  void getPreference<unknown>(PROVIDER_FAILURE_REPORTING_PREFERENCE_KEY)
    .then(async (enabled) => {
      if (enabled !== true) return;
      await window.animonkey?.account.reportProviderFailure({
        provider: provider as AnivexaProviderId,
        status,
        consentVersion: 'provider-failure-v1',
      });
    })
    .catch(() => undefined);
}

function orderedProviders(index: EpisodeIndex): string[] {
  return [
    ...PROVIDER_PRIORITY.filter((provider) => provider in index),
    ...Object.keys(index).filter(
      (provider) => !PROVIDER_PRIORITY.includes(provider),
    ),
  ];
}

function parseEpisodeId(episodeId: string): {
  animeId: string;
  audio: 'sub' | 'dub';
  number: number;
} {
  const match = episodeId.match(/^(\d+):(sub|dub):(\d+)$/);
  if (!match) throw new Error('Identificador do episódio inválido.');
  return {
    animeId: match[1],
    audio: match[2] as 'sub' | 'dub',
    number: Number(match[3]),
  };
}

function matchingEpisodes(
  index: EpisodeIndex,
  audio: 'sub' | 'dub',
  number: number,
) {
  return orderedProviders(index).flatMap((provider) => {
    const episode = index[provider]?.episodes?.[audio]?.find(
      (item) => Number(item.number) === number,
    );
    return episode ? [{ provider, episode }] : [];
  });
}

function matchingCachedEpisodes(
  cachedEpisode: AnimeEpisode,
  audio: 'sub' | 'dub',
  number: number,
): ReturnType<typeof matchingEpisodes> | null {
  const providerEpisodeIds = cachedEpisode.providerEpisodeIds;
  if (
    !providerEpisodeIds ||
    typeof providerEpisodeIds !== 'object' ||
    Array.isArray(providerEpisodeIds)
  )
    return null;

  const providerNames = Object.keys(providerEpisodeIds);
  if (
    !providerNames.every((provider) =>
      /^[a-z][a-z0-9_-]{0,39}$/i.test(provider),
    )
  )
    return null;

  for (const provider of providerNames) {
    const entry = providerEpisodeIds[provider];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry))
      return null;
    if (
      entry.sub !== undefined &&
      entry.sub !== null &&
      typeof entry.sub !== 'string'
    )
      return null;
    if (
      entry.dub !== undefined &&
      entry.dub !== null &&
      typeof entry.dub !== 'string'
    )
      return null;
  }

  const orderedNames = [
    ...PROVIDER_PRIORITY.filter((provider) => provider in providerEpisodeIds),
    ...providerNames.filter(
      (provider) => !PROVIDER_PRIORITY.includes(provider),
    ),
  ];
  return orderedNames.flatMap((provider) => {
    const entry = providerEpisodeIds[provider];
    if (!entry || !Object.hasOwn(entry, audio)) return [];
    const id = entry[audio];
    return [
      {
        provider,
        episode: { ...(typeof id === 'string' ? { id } : {}), number },
      },
    ];
  });
}

function watchPath(
  provider: string,
  animeId: string,
  audio: 'sub' | 'dub',
  episode: ProviderEpisode,
  number: number,
): string {
  const suffix = episode.id?.split('/').pop();
  const providerEpisode = suffix?.startsWith(`${provider}-`)
    ? suffix.slice(provider.length + 1)
    : String(number);
  return `/watch/${encodeURIComponent(provider)}/${encodeURIComponent(animeId)}/${audio}/${encodeURIComponent(`${provider}-${providerEpisode}`)}`;
}

function supportedLanguages(
  payload: StreamPayload,
  stream: NonNullable<StreamPayload['streams']>[number],
  includePayloadSubtitles = true,
): Array<'pt-BR' | 'en'> {
  const found = new Set<'pt-BR' | 'en'>();
  for (const track of [
    ...(stream.subtitles ?? []),
    ...(includePayloadSubtitles ? (payload.subtitles ?? []) : []),
  ]) {
    const languageValues = [
      track.srclang,
      track.lang,
      track.label,
      track.language,
    ].filter(
      (item): item is string =>
        typeof item === 'string' && item.trim().length > 0,
    );
    const normalized = languageValues
      .map((language) => normalizeSubtitleLanguage(language))
      .find((language): language is 'pt-BR' | 'en' => language !== null);
    if (normalized) found.add(normalized);
  }
  return (['pt-BR', 'en'] as const).filter((language) => found.has(language));
}

function subtitlePriority(server: EpisodeServer): number {
  if (server.subtitleLanguages.includes('pt-BR')) return 0;
  if (server.subtitlePresentation === 'embedded') return 1;
  if (server.subtitleLanguages.includes('en')) return 2;
  return 3;
}

function subtitleType(value: unknown): 'softsub' | 'hardsub' | 'unknown' {
  const normalized =
    typeof value === 'string'
      ? value
          .trim()
          .toLowerCase()
          .replace(/[^a-z]/g, '')
      : '';
  if (/(hard|hsub|burn)/.test(normalized)) return 'hardsub';
  if (/(soft|sub)/.test(normalized)) return 'softsub';
  return 'unknown';
}

function asTimestamp(value: unknown): EpisodeTimestamp | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const maybe = value as { start?: unknown; end?: unknown };
  if (
    typeof maybe.start !== 'number' ||
    typeof maybe.end !== 'number' ||
    !Number.isFinite(maybe.start) ||
    !Number.isFinite(maybe.end) ||
    maybe.start < 0 ||
    maybe.end <= maybe.start
  )
    return undefined;
  return { start: maybe.start, end: maybe.end };
}

function mapTracks(
  payload: StreamPayload,
  stream: NonNullable<StreamPayload['streams']>[number],
): EpisodeSubtitle[] {
  const tracks = new Map<string, EpisodeSubtitle>();
  const isHardSub =
    subtitleType(stream.subtitleType ?? stream.server) === 'hardsub';
  for (const track of [
    ...(stream.subtitles ?? []),
    ...(isHardSub ? [] : (payload.subtitles ?? [])),
  ]) {
    const url =
      typeof track.url === 'string'
        ? track.url
        : typeof track.file === 'string'
          ? track.file
          : undefined;
    if (!url || tracks.has(url)) continue;
    const languageValues = [
      track.srclang,
      track.lang,
      track.label,
      track.language,
    ].filter(
      (item): item is string =>
        typeof item === 'string' && item.trim().length > 0,
    );
    const lang =
      languageValues.find((item) => normalizeSubtitleLanguage(item)) ??
      languageValues[0];
    const format = getSubtitleFormat(url);
    const label =
      (typeof track.label === 'string' && track.label.trim()) ||
      (typeof track.title === 'string' && track.title.trim()) ||
      undefined;
    tracks.set(url, {
      kind: 'captions',
      url,
      lang,
      ...(label ? { label } : {}),
      ...(typeof track.default === 'boolean' ? { default: track.default } : {}),
      ...(format ? { format } : {}),
    });
  }
  if (stream.thumbnails_vtt)
    tracks.set(stream.thumbnails_vtt, {
      kind: 'thumbnails',
      url: stream.thumbnails_vtt,
    });
  return [...tracks.values()];
}

export const AnivexaCatalog = {
  async episodes(
    animeId: string,
    signal?: AbortSignal,
  ): Promise<AnimeEpisode[]> {
    if (!/^\d+$/.test(animeId)) return [];
    const index = await getEpisodeIndex(animeId, signal);
    const episodes = new Map<number, AnimeEpisode>();
    for (const provider of orderedProviders(index)) {
      for (const audio of ['sub', 'dub'] as const) {
        for (const episode of index[provider]?.episodes?.[audio] ?? []) {
          const number = Number(episode.number);
          if (!Number.isSafeInteger(number) || number < 0) continue;
          const episodeId = `${animeId}:${audio}:${number}`;
          const existing = episodes.get(number);
          const entry: AnimeEpisode = existing ?? {
            id: episodeId,
            number,
            isSubbed: false,
            isDubbed: false,
          };

          if (audio === 'sub') {
            entry.subEpisodeId ??= episodeId;
            entry.id = entry.subEpisodeId;
            entry.isSubbed = true;
          } else {
            entry.dubEpisodeId ??= episodeId;
            if (!entry.subEpisodeId) entry.id = entry.dubEpisodeId;
            entry.isDubbed = true;
          }
          entry.providerEpisodeIds ??= {};
          entry.providerEpisodeIds[provider] ??= {};
          if (!Object.hasOwn(entry.providerEpisodeIds[provider], audio)) {
            entry.providerEpisodeIds[provider][audio] = episode.id ?? null;
          }
          entry.title ??= episode.title;
          entry.description ??= episode.description;
          entry.image ??= episode.image;
          episodes.set(number, entry);
        }
      }
    }
    return [...episodes.values()].sort(
      (first, second) => first.number - second.number,
    );
  },

  async servers(
    episodeId: string,
    signal?: AbortSignal,
    onProgress?: (progress: EpisodeServersProgress) => void,
    cachedEpisode?: AnimeEpisode,
  ): Promise<EpisodeServer[]> {
    const startedAt = performance.now();
    const { animeId, audio, number } = parseEpisodeId(episodeId);
    const cachedCandidates = cachedEpisode
      ? matchingCachedEpisodes(cachedEpisode, audio, number)
      : null;
    const candidates =
      cachedCandidates ??
      matchingEpisodes(await getEpisodeIndex(animeId, signal), audio, number);
    const results: EpisodeServer[][] = candidates.map(() => []);
    const failedProviders: string[] = [];
    let completedProviders = 0;
    onProgress?.({
      servers: [],
      completedProviders,
      totalProviders: candidates.length,
      elapsedMs: Math.round(performance.now() - startedAt),
      failedProviders: [],
    });

    await Promise.all(
      candidates.map(async ({ provider, episode }, candidateIndex) => {
        try {
          const payload = await getJson<StreamPayload>(
            watchPath(provider, animeId, audio, episode, number),
            signal,
          );
          results[candidateIndex] = (payload.streams ?? []).flatMap(
            (stream, streamIndex) => {
              if (!stream.url) return [];
              const presentation = subtitleType(
                stream.subtitleType ?? stream.server,
              );
              const languages = supportedLanguages(
                payload,
                stream,
                presentation !== 'hardsub',
              );
              const serverName = stream.server ?? `Fonte ${streamIndex + 1}`;
              if (languages.length === 0) return [];
              return [
                {
                  id: `${provider}|${streamIndex}`,
                  provider,
                  serverName,
                  subtitleLanguages: languages,
                  ...(presentation === 'hardsub'
                    ? { subtitlePresentation: 'embedded' as const }
                    : languages.length
                      ? { subtitlePresentation: 'tracks' as const }
                      : {}),
                  subtitleType: presentation,
                },
              ];
            },
          );
        } catch (cause) {
          if (signal?.aborted) throw signal.reason ?? cause;
          failedProviders.push(provider);
          results[candidateIndex] = [];
        } finally {
          completedProviders += 1;
          onProgress?.({
            servers: results
              .flat()
              .sort(
                (first, second) =>
                  subtitlePriority(first) - subtitlePriority(second),
              ),
            completedProviders,
            totalProviders: candidates.length,
            elapsedMs: Math.round(performance.now() - startedAt),
            failedProviders: [...failedProviders],
          });
        }
      }),
    );
    return results
      .flat()
      .sort(
        (first, second) => subtitlePriority(first) - subtitlePriority(second),
      );
  },

  async sources(
    episodeId: string,
    serverId?: string,
    signal?: AbortSignal,
    cachedEpisode?: AnimeEpisode,
  ): Promise<EpisodeSources> {
    const { animeId, audio, number } = parseEpisodeId(episodeId);
    const wanted = serverId?.split('|');
    if (
      wanted &&
      (!/^[a-z0-9_-]+$/i.test(wanted[0]) || !/^\d+$/.test(wanted[1] ?? ''))
    )
      throw new Error('Servidor de episódio inválido.');
    const cachedCandidates = cachedEpisode
      ? matchingCachedEpisodes(cachedEpisode, audio, number)
      : null;
    const candidates = (
      cachedCandidates ??
      matchingEpisodes(await getEpisodeIndex(animeId, signal), audio, number)
    ).filter(({ provider }) => !wanted || provider === wanted[0]);
    let sourceLookupFailed = false;
    for (const { provider, episode } of candidates) {
      try {
        const payload = await getJson<StreamPayload>(
          watchPath(provider, animeId, audio, episode, number),
          signal,
        );
        const streams = payload.streams ?? [];
        const stream = wanted
          ? streams[Number(wanted[1])]
          : (streams.find((item) => item.url && item.isActive) ??
            streams.find((item) => item.url));
        if (!stream?.url) continue;
        const type = String(stream.type ?? '').toLowerCase();
        const isHls = type === 'hls' || /\.m3u8?(?:$|\?)/i.test(stream.url);
        const isDash = type === 'dash' || /\.mpd(?:$|\?)/i.test(stream.url);
        const embedUrl =
          typeof stream.embedUrl === 'string'
            ? stream.embedUrl
            : typeof stream.embed === 'string'
              ? stream.embed
              : type === 'embed'
                ? stream.url
                : undefined;
        const referer =
          stream.referer ??
          stream.headers?.Referer ??
          stream.headers?.referer ??
          inferRefererFromEmbed(embedUrl);
        return {
          headers: {
            ...(payload.headers ?? {}),
            ...(stream.headers ?? {}),
            ...(referer ? { Referer: referer } : {}),
          },
          ...(isHls || isDash
            ? {
                sourceUrl: stream.url,
                format: isHls ? ('hls' as const) : ('dash' as const),
              }
            : !embedUrl
              ? { sourceUrl: stream.url, format: 'mp4' as const }
              : {}),
          subtitles: mapTracks(payload, stream),
          subtitleType: subtitleType(stream.subtitleType ?? stream.server),
          embedUrl,
          playlistKey: stream.playlist_key ?? stream.key,
          intro: asTimestamp(stream.intro ?? payload.intro),
          outro: asTimestamp(stream.outro ?? payload.outro),
        };
      } catch (cause) {
        if (signal?.aborted) throw signal.reason;
        if (
          cause instanceof AnivexaHttpError &&
          isProviderFailureHttpStatus(cause.status)
        ) {
          queueProviderFailureReport(provider, cause.status);
        }
        sourceLookupFailed = true;
      }
    }
    if (sourceLookupFailed)
      throw new Error(
        'Não foi possível consultar a transmissão deste servidor. Tente outro servidor.',
      );
    throw new Error('Nenhuma fonte disponível para este episódio.');
  },
};
