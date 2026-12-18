export const AUDIO_LANGUAGE_PREFERENCE_KEY = 'player.audio-language';
export const DEFAULT_AUDIO_LANGUAGE = 'auto';
export const AUDIO_LANGUAGE_VALUES = ['auto', 'ja', 'en', 'pt-BR'] as const;

export type AudioLanguagePreference = (typeof AUDIO_LANGUAGE_VALUES)[number];

export function isAudioLanguagePreference(
  value: unknown,
): value is AudioLanguagePreference {
  return (
    typeof value === 'string' &&
    AUDIO_LANGUAGE_VALUES.includes(value as AudioLanguagePreference)
  );
}

export function normalizeAudioLanguagePreference(
  value: unknown,
): AudioLanguagePreference {
  return isAudioLanguagePreference(value) ? value : DEFAULT_AUDIO_LANGUAGE;
}

export function findPreferredAudioTrackIndex(
  tracks: readonly { language: string }[],
  preference: AudioLanguagePreference,
): number {
  if (preference === DEFAULT_AUDIO_LANGUAGE) return -1;
  const wanted = preference.toLowerCase();
  const exactMatch = tracks.findIndex(
    (track) => track.language.toLowerCase() === wanted,
  );
  if (exactMatch >= 0) return exactMatch;

  const baseLanguage = wanted.split('-')[0];
  return tracks.findIndex(
    (track) => track.language.toLowerCase().split('-')[0] === baseLanguage,
  );
}
