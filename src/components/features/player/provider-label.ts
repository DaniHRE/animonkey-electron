export function providerLabel(provider: string): string {
  const labels: Record<string, string> = {
    anihq: 'AniHQ',
    reiname: 'Reanime',
    anikoto: 'AniKoto',
    animegg: 'AnimeGG',
    anineko: 'AniNeko',
    anibdapp: 'AniBD App',
    '2dhive': '2DHive',
    anibd: 'AniBD',
    aniwaves: 'AniWaves',
    senshi: 'Senshi',
    anizone: 'AniZone',
    animeonsen: 'AnimeOnsen',
    animedunya: 'Animedunia',
    kaa: 'KAA',
    animenosub: 'AnimeNoSub',
    pahenime: 'Pahenime',
    anipm: 'Ani.pm',
    mmani: 'MMani',
    mkissa: 'MKissa',
  };
  const knownLabel = labels[provider.toLowerCase()];
  if (knownLabel) return knownLabel;
  return provider
    .replaceAll('_', ' ')
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
