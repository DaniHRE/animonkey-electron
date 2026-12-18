import type { EpisodeSubtitle } from '@/types/player';

export type SupportedSubtitleLanguage = 'pt-BR' | 'en';

export function normalizeSubtitleLanguage(
  language: string,
): SupportedSubtitleLanguage | null {
  const normalized = language
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll('_', '-');
  if (
    /^(pt|por)(?:-[a-z0-9]+)*$/.test(normalized) ||
    /^(pt|por)br$/.test(normalized) ||
    /\b(?:portugues|portuguese|brazilian|brazil)\b/.test(normalized)
  )
    return 'pt-BR';
  if (
    /^(en|eng)(?:-[a-z0-9]+)*$/.test(normalized) ||
    /\benglish\b/.test(normalized)
  )
    return 'en';
  return null;
}

export function getSubtitleLabel(language: string): string {
  const normalized = normalizeSubtitleLanguage(language);
  if (normalized === 'pt-BR') return 'Português (Brasil)';
  if (normalized === 'en') return 'English';
  return language.trim();
}

export function getSubtitleFormat(url: string): 'ass' | 'ssa' | null {
  try {
    const extension = new URL(url, 'https://subtitle.invalid').pathname
      .split('.')
      .pop()
      ?.toLowerCase();
    return extension === 'ass' || extension === 'ssa' ? extension : null;
  } catch {
    return null;
  }
}

export function filterSubtitles(
  subtitles: EpisodeSubtitle[],
): EpisodeSubtitle[] {
  const seenUrls = new Set<string>();
  const available: EpisodeSubtitle[] = [];
  for (const subtitle of subtitles) {
    if (
      subtitle.kind !== 'captions' ||
      !subtitle.lang ||
      seenUrls.has(subtitle.url)
    )
      continue;
    const language = normalizeSubtitleLanguage(subtitle.lang);
    if (!language) continue;
    seenUrls.add(subtitle.url);
    available.push(subtitle);
  }
  return available;
}

export function getPreferredSubtitle(
  subtitles: EpisodeSubtitle[],
  preferredLanguage: SupportedSubtitleLanguage = 'pt-BR',
): EpisodeSubtitle | undefined {
  const languageTracks = subtitles.filter(
    (subtitle) =>
      subtitle.kind === 'captions' &&
      normalizeSubtitleLanguage(subtitle.lang ?? '') === preferredLanguage,
  );
  const fullTracks = languageTracks.filter(
    (subtitle) => !/\bforced\b|\bsd[h]?\b/i.test(subtitle.label ?? ''),
  );

  return (
    fullTracks.find((subtitle) => subtitle.default) ??
    fullTracks[0] ??
    languageTracks.find((subtitle) => subtitle.default) ??
    languageTracks[0]
  );
}
