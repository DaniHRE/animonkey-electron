import {
  isDASHProvider,
  isHLSProvider,
  MediaPlayer,
  MediaProvider,
  Track,
  type MediaPlayerInstance,
  type MediaProviderAdapter,
  type MediaTimeUpdateEventDetail,
} from '@vidstack/react';
import {
  defaultLayoutIcons,
  DefaultVideoLayout,
} from '@vidstack/react/player/layouts/default';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePlaybackController } from '@/hooks/use-playback-controller';
import type {
  EpisodeSources,
  EpisodeSubtitle,
  EpisodeTimestamp,
} from '@/types/player';
import { createMediaProxyUrl } from '@/lib/media-proxy';
import { createASSRenderer } from '@/lib/player/ass-renderer';
import { resolvePlaybackSource } from '@/lib/player-source-resolver';
import {
  filterSubtitles,
  getPreferredSubtitle,
  getSubtitleLabel,
} from '@/lib/subtitle';
import { useLocalPreference } from '@/hooks/use-local-preference';
import {
  DEFAULT_SUBTITLE_SIZE,
  normalizeSubtitleSize,
  SUBTITLE_SIZE_PREFERENCE_KEY,
} from '@/lib/subtitle-appearance';
import {
  AUDIO_LANGUAGE_PREFERENCE_KEY,
  DEFAULT_AUDIO_LANGUAGE,
  findPreferredAudioTrackIndex,
  normalizeAudioLanguagePreference,
} from '@/lib/audio-language-preference';
import {
  DEFAULT_PLAYER_SHORTCUT_PREFERENCES,
  normalizePlayerShortcutPreferences,
  PLAYER_SHORTCUT_PREFERENCE_KEY,
  toVidstackPlayerKeyShortcuts,
} from '@/lib/player-keyboard-shortcuts';
import '@vidstack/react/player/styles/default/theme.css';
import '@vidstack/react/player/styles/default/layouts/video.css';
import './vidstack-video-player.css';

interface Props {
  sources: EpisodeSources | null;
  sourceId?: string;
  title: string;
  poster?: string;
  loading: boolean;
  loadingLabel?: string;
  error?: string | null;
  onRetry?: () => void;
  onSourceFailure?: () => boolean;
  initialTime?: number;
  onProgress?: (currentTime: number, duration: number) => void;
}

type SubtitleFormat = 'vtt' | 'srt' | 'ass' | 'ssa' | 'json';
const PLAYER_VOLUME_PREFERENCE_KEY = 'player.volume';
const DEFAULT_PLAYER_VOLUME = 1;

function normalizePlayerVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    return DEFAULT_PLAYER_VOLUME;
  return Math.min(1, Math.max(0, value));
}

function formatChapterTime(time: number): string {
  const milliseconds = Math.round(time * 1000);
  const hours = Math.floor(milliseconds / 3_600_000);
  const minutes = Math.floor(milliseconds / 60_000) % 60;
  const seconds = Math.floor(milliseconds / 1000) % 60;
  const clock = [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
  return clock + '.' + String(milliseconds % 1000).padStart(3, '0');
}

function createChapterVtt(
  intro?: EpisodeTimestamp,
  outro?: EpisodeTimestamp,
): string {
  const ranges = [
    ...(intro ? [{ ...intro, title: 'Abertura' }] : []),
    ...(outro ? [{ ...outro, title: 'Encerramento' }] : []),
  ]
    .filter(
      (range) =>
        Number.isFinite(range.start) &&
        Number.isFinite(range.end) &&
        range.start >= 0 &&
        range.end > range.start,
    )
    .sort((first, second) => first.start - second.start);
  if (!ranges.length) return '';

  let cursor = 0;
  const cues = ranges
    .filter((range) => {
      if (range.start < cursor) return false;
      cursor = range.end;
      return true;
    })
    .map(
      (range) =>
        formatChapterTime(range.start) +
        ' --> ' +
        formatChapterTime(range.end) +
        '\n' +
        range.title,
    )
    .join('\n\n');
  if (!cues) return '';
  return 'WEBVTT\n\n' + cues + '\n';
}

function getSubtitleFormat(subtitle: EpisodeSubtitle): SubtitleFormat {
  if (subtitle.format === 'ass' || subtitle.format === 'ssa')
    return subtitle.format;
  try {
    const extension = new URL(subtitle.url, 'https://subtitle.invalid').pathname
      .split('.')
      .pop()
      ?.toLowerCase();
    if (
      extension === 'vtt' ||
      extension === 'srt' ||
      extension === 'json' ||
      extension === 'ass' ||
      extension === 'ssa'
    )
      return extension;
  } catch {
    // Use the common text track format when the URL cannot be parsed.
  }
  return 'vtt';
}

export function VidstackVideoPlayer({
  sources,
  sourceId,
  title,
  poster,
  loading,
  loadingLabel = 'Preparando transmissão…',
  error,
  onRetry,
  onSourceFailure,
  initialTime,
  onProgress,
}: Props) {
  const playerRef = useRef<MediaPlayerInstance | null>(null);
  const {
    value: savedVolume,
    update: updateVolumePreference,
    loaded: volumePreferenceLoaded,
  } = useLocalPreference<unknown>(
    PLAYER_VOLUME_PREFERENCE_KEY,
    DEFAULT_PLAYER_VOLUME,
  );
  const playerVolume = normalizePlayerVolume(savedVolume);
  const { value: savedSubtitleSize } = useLocalPreference<unknown>(
    SUBTITLE_SIZE_PREFERENCE_KEY,
    DEFAULT_SUBTITLE_SIZE,
  );
  const subtitleSize = normalizeSubtitleSize(savedSubtitleSize);
  const { value: savedAudioLanguage, loaded: audioLanguagePreferenceLoaded } =
    useLocalPreference<unknown>(
      AUDIO_LANGUAGE_PREFERENCE_KEY,
      DEFAULT_AUDIO_LANGUAGE,
    );
  const audioLanguage = normalizeAudioLanguagePreference(savedAudioLanguage);
  const { value: savedPlayerShortcuts } = useLocalPreference<unknown>(
    PLAYER_SHORTCUT_PREFERENCE_KEY,
    DEFAULT_PLAYER_SHORTCUT_PREFERENCES,
  );
  const playerShortcutPreferences = useMemo(
    () => normalizePlayerShortcutPreferences(savedPlayerShortcuts),
    [savedPlayerShortcuts],
  );
  const playerKeyShortcuts = useMemo(
    () => toVidstackPlayerKeyShortcuts(playerShortcutPreferences),
    [playerShortcutPreferences],
  );
  const volumePreferenceReady = useRef(false);
  const sourceKey =
    sourceId ??
    `${sources?.format ?? ''}:${sources?.sourceUrl ?? ''}:${sources?.embedUrl ?? ''}`;
  const {
    fallback: activeFallback,
    reportFailure: reportPlaybackFailure,
    markHealthy,
    reset: resetPlayback,
  } = usePlaybackController({ sourceKey, sources, onSourceFailure });
  const resolvedSource = resolvePlaybackSource(sources, {
    direct: activeFallback.direct,
    embed: activeFallback.embed,
  });
  const embedUrl =
    resolvedSource.kind === 'embed'
      ? resolvedSource.url
      : resolvedSource.kind === 'media'
        ? resolvedSource.embedUrl
        : '';
  const useEmbed = resolvedSource.kind === 'embed';
  const playbackKey = `${sourceKey}:${activeFallback.direct ? 'direct' : 'proxy'}:${useEmbed ? 'embed' : 'media'}`;
  const [mediaLoadingState, setMediaLoadingState] = useState<{
    key: string;
    value: boolean;
  }>({ key: '', value: false });
  const [skipState, setSkipState] = useState<{
    key: string;
    value: { label: string; time: number } | null;
  }>({ key: '', value: null });
  const mediaLoading =
    mediaLoadingState.key === playbackKey
      ? mediaLoadingState.value
      : Boolean(sources?.sourceUrl && !useEmbed);
  const skip = skipState.key === playbackKey ? skipState.value : null;
  const lastSavedAt = useRef(0);
  const resumed = useRef(false);
  const seekPending = useRef(false);
  const playbackRequested = useRef(false);
  const sourcesRef = useRef(sources);
  const audioPreferenceAttempt = useRef<{
    key: string;
    count: number;
  } | null>(null);

  const activeSource =
    resolvedSource.kind === 'media' ? resolvedSource.url : '';
  const auth = sources?.headers.Authorization ?? sources?.headers.authorization;
  const subtitles = useMemo(
    () => filterSubtitles(sources?.subtitles ?? []),
    [sources?.subtitles],
  );
  const hasAssSubtitles = subtitles.some((track) => {
    const format = getSubtitleFormat(track);
    return format === 'ass' || format === 'ssa';
  });
  const defaultSubtitle = getPreferredSubtitle(subtitles);
  const intro = sources?.intro;
  const outro = sources?.outro;

  useEffect(() => {
    if (!volumePreferenceLoaded) return;
    volumePreferenceReady.current = true;
    if (savedVolume !== playerVolume) updateVolumePreference(playerVolume);
  }, [
    playerVolume,
    savedVolume,
    updateVolumePreference,
    volumePreferenceLoaded,
  ]);

  const chapterContent = useMemo(
    () => createChapterVtt(intro, outro),
    [intro, outro],
  );

  useEffect(() => {
    sourcesRef.current = sources;
  }, [sources]);

  useEffect(() => {
    resumed.current = false;
    seekPending.current = false;
    playbackRequested.current = false;
    lastSavedAt.current = 0;
  }, [playbackKey]);

  const setPlaybackLoading = useCallback(
    (value: boolean) => setMediaLoadingState({ key: playbackKey, value }),
    [playbackKey],
  );

  const setPlaybackSkip = useCallback(
    (value: { label: string; time: number } | null) =>
      setSkipState({ key: playbackKey, value }),
    [playbackKey],
  );

  const handleProviderChange = useCallback(
    (provider: MediaProviderAdapter | null) => {
      if (isHLSProvider(provider)) {
        provider.library = () => import('hls.js');
        provider.config = {
          ...provider.config,
          xhrSetup: (xhr, url) => {
            if (auth && url.startsWith('animonkey-media://proxy/'))
              xhr.setRequestHeader('Authorization', auth);
          },
        };
      }
      if (isDASHProvider(provider)) {
        provider.library = () => import('dashjs');
        provider.onInstance((dash) => {
          dash.addRequestInterceptor(
            (request: { url: string; headers?: Record<string, string> }) => {
              if (/^https?:\/\//i.test(request.url) && sourcesRef.current)
                request.url = createMediaProxyUrl(
                  request.url,
                  sourcesRef.current,
                );
              if (auth)
                request.headers = { ...request.headers, Authorization: auth };
              return Promise.resolve(request);
            },
          );
        });
      }
    },
    [auth],
  );

  const handleTimeUpdate = useCallback(
    ({ currentTime }: MediaTimeUpdateEventDetail) => {
      const player = playerRef.current;
      if (!player) return;
      const duration = player.duration;
      const now = Date.now();
      if (duration > 0 && now - lastSavedAt.current >= 5000) {
        lastSavedAt.current = now;
        onProgress?.(currentTime, duration);
      }
      if (
        !resumed.current &&
        initialTime &&
        initialTime > 0 &&
        duration > initialTime
      ) {
        resumed.current = true;
        player.remoteControl.seek(initialTime);
      }
      if (intro && currentTime >= intro.start && currentTime < intro.end)
        setPlaybackSkip({ label: 'Pular abertura', time: intro.end });
      else if (outro && currentTime >= outro.start && currentTime < outro.end)
        setPlaybackSkip({ label: 'Pular encerramento', time: outro.end });
      else setPlaybackSkip(null);
    },
    [initialTime, intro, onProgress, outro, setPlaybackSkip],
  );

  const handleVolumeChange = useCallback(
    ({ volume }: { volume: number }) => {
      if (!volumePreferenceReady.current || !volumePreferenceLoaded) return;
      const nextVolume = normalizePlayerVolume(volume);
      if (nextVolume !== playerVolume) updateVolumePreference(nextVolume);
    },
    [playerVolume, updateVolumePreference, volumePreferenceLoaded],
  );

  const applyPreferredAudioTrack = useCallback(
    (retry = false) => {
      const player = playerRef.current;
      const audioTracks = player
        ? Array.from(player.audioTracks, (track) => ({
            language: track?.language ?? '',
          }))
        : [];
      const trackSetKey = audioTracks
        .map((track) =>
          track.language.trim().replaceAll('_', '-').toLowerCase(),
        )
        .join(',');
      const attemptKey = `${playbackKey}:${audioLanguage}:${trackSetKey}`;
      if (
        !player ||
        !audioLanguagePreferenceLoaded ||
        (audioPreferenceAttempt.current?.key === attemptKey &&
          (!retry || audioPreferenceAttempt.current.count >= 2)) ||
        audioTracks.length === 0
      )
        return;

      const trackIndex = findPreferredAudioTrackIndex(
        audioTracks,
        audioLanguage,
      );
      const preferredTrack = player.audioTracks[trackIndex];
      if (trackIndex < 0 || !preferredTrack) return;
      if (preferredTrack.selected) {
        audioPreferenceAttempt.current = { key: attemptKey, count: 2 };
        return;
      }

      player.remoteControl.changeAudioTrack(trackIndex);
      audioPreferenceAttempt.current = {
        key: attemptKey,
        count:
          audioPreferenceAttempt.current?.key === attemptKey
            ? audioPreferenceAttempt.current.count + 1
            : 1,
      };
    },
    [audioLanguage, audioLanguagePreferenceLoaded, playbackKey],
  );

  useEffect(() => {
    applyPreferredAudioTrack();
  }, [applyPreferredAudioTrack]);

  const retryPlayback = useCallback(() => {
    resumed.current = false;
    resetPlayback();
    setPlaybackLoading(false);
    onRetry?.();
  }, [onRetry, resetPlayback, setPlaybackLoading]);

  const sourceType =
    resolvedSource.kind === 'media' ? resolvedSource.type : 'video/mp4';
  const canMountPlayer = resolvedSource.kind === 'media';
  const playerError =
    error ??
    (activeFallback.failed
      ? 'Não foi possível reproduzir esta fonte.'
      : !loading && !activeSource && !embedUrl
        ? 'Nenhuma fonte disponível para este episódio.'
        : null);
  const statusLabel = loading
    ? loadingLabel
    : mediaLoading
      ? 'Carregando vídeo…'
      : null;
  const showOverlay = loading || mediaLoading || Boolean(playerError);

  useEffect(() => {
    if (!canMountPlayer || !hasAssSubtitles) return;
    const player = playerRef.current;
    if (!player) return;

    const renderer = createASSRenderer();
    player.textRenderers.add(renderer);
    return () => player.textRenderers.remove(renderer);
  }, [canMountPlayer, hasAssSubtitles, playbackKey]);

  return (
    <div
      className="vidstack-player relative aspect-video w-full overflow-hidden rounded-xl bg-black"
      data-subtitle-size={subtitleSize}
    >
      {showOverlay && (
        <div
          className={`absolute inset-0 z-20 grid place-items-center bg-black/55 backdrop-blur-[2px]${playerError ? '' : ' pointer-events-none'}`}
        >
          <div className="max-w-md rounded-2xl border border-white/10 bg-[#101012]/90 px-7 py-5 text-center shadow-2xl">
            <p
              role={playerError ? 'alert' : 'status'}
              className={
                playerError ? 'text-sm text-red-100' : 'text-sm text-white/75'
              }
            >
              {playerError ?? statusLabel}
            </p>
            {playerError && onRetry && (
              <button
                type="button"
                onClick={retryPlayback}
                className="mt-3 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"
              >
                Tentar novamente
              </button>
            )}
          </div>
        </div>
      )}
      {canMountPlayer && (
        <MediaPlayer
          key={`${sourceKey}:${activeFallback.direct}`}
          ref={playerRef}
          className="h-full w-full"
          title={title}
          poster={poster}
          volume={playerVolume}
          src={{ src: activeSource, type: sourceType }}
          keyTarget="document"
          keyShortcuts={playerKeyShortcuts}
          playsInline
          preload="none"
          onProviderChange={handleProviderChange}
          onAudioTracksChange={() => applyPreferredAudioTrack()}
          onVolumeChange={handleVolumeChange}
          onPlay={() => {
            playbackRequested.current = true;
          }}
          onCanPlay={() => {
            applyPreferredAudioTrack(true);
            setPlaybackLoading(false);
            markHealthy();
          }}
          onSeeking={() => {
            seekPending.current = true;
          }}
          onWaiting={() => {
            if (playbackRequested.current && !seekPending.current)
              setPlaybackLoading(true);
          }}
          onSeeked={() => {
            setPlaybackLoading(false);
          }}
          onPlaying={() => {
            if (playerRef.current?.paused) {
              setPlaybackLoading(false);
              return;
            }
            playbackRequested.current = true;
            seekPending.current = false;
            setPlaybackLoading(false);
            markHealthy();
          }}
          onTimeUpdate={handleTimeUpdate}
          onPause={() => {
            playbackRequested.current = false;
            setPlaybackLoading(false);
            const player = playerRef.current;
            if (player && player.duration > 0)
              onProgress?.(player.currentTime, player.duration);
          }}
          onError={reportPlaybackFailure}
        >
          <MediaProvider>
            {subtitles.map((subtitle) => (
              <Track
                key={subtitle.url}
                src={createMediaProxyUrl(subtitle.url, sources!)}
                type={getSubtitleFormat(subtitle)}
                kind="captions"
                label={`${subtitle.label?.trim() || getSubtitleLabel(subtitle.lang ?? '')} · ${getSubtitleFormat(subtitle).toUpperCase()}`}
                lang={subtitle.lang?.toLowerCase() ?? 'und'}
                default={subtitle.url === defaultSubtitle?.url}
              />
            ))}
            {chapterContent && (
              <Track
                key={`${sourceKey}:chapters`}
                content={chapterContent}
                type="vtt"
                kind="chapters"
                label="Capítulos"
                lang="pt"
                default
              />
            )}
          </MediaProvider>
          <DefaultVideoLayout
            icons={defaultLayoutIcons}
            thumbnails={
              sources?.subtitles.find((track) => track.kind === 'thumbnails')
                ? createMediaProxyUrl(
                    sources.subtitles.find(
                      (track) => track.kind === 'thumbnails',
                    )!.url,
                    sources,
                  )
                : undefined
            }
          />
        </MediaPlayer>
      )}
      {useEmbed && embedUrl && (
        <iframe
          src={embedUrl}
          title={title}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 size-full"
        />
      )}
      {skip && (
        <button
          type="button"
          onClick={() => playerRef.current?.remoteControl.seek(skip.time)}
          className="absolute right-4 bottom-16 z-10 rounded-lg border border-white/25 bg-black/80 px-3 py-2 text-xs font-bold text-white hover:border-[#49d77a]"
        >
          {skip.label} →
        </button>
      )}
    </div>
  );
}
