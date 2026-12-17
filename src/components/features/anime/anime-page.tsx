import {
  Bookmark,
  BookmarkCheck,
  Bell,
  BellRing,
  Check,
  Clapperboard,
  Clock,
  Maximize2,
  Play,
  Share2,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getRouteApi, Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimeCard } from '@/components/shared/anime-card';
import { AnimeCharacterCarousel } from '@/components/features/anime/anime-character-carousel';
import { AnimeEpisodeList } from '@/components/features/anime/anime-episode-list';
import { AnimeRelationsGrid } from '@/components/features/anime/anime-relations-grid';
import { animeQueries } from '@/services/anime-queries';
import { getAnimeImage, resolveAnimeTitle, stripHtml } from '@/lib/anime';
import { useWatchLater } from '@/hooks/use-watch-later';
import { useAiringNotificationPreferences } from '@/hooks/use-airing-notification-preferences';
import { useAdultContentPreference } from '@/hooks/use-adult-content-preference';
import { useAnimeRating } from '@/hooks/use-anime-rating';
import { useTitleLanguage } from '@/hooks/use-title-language';
import { notifyActionFeedback } from '@/lib/action-feedback';

type DetailTab = 'episodes' | 'characters' | 'relations';
const animeRoute = getRouteApi('/anime/$id');

export function AnimePage() {
  const { titleLanguage } = useTitleLanguage();
  const { id } = animeRoute.useParams();
  const queryClient = useQueryClient();
  const { includeAdult } = useAdultContentPreference();
  const animeQuery = useQuery(
    animeQueries.detail(queryClient, id, includeAdult),
  );
  const anime = animeQuery.data ?? null;
  const episodesQuery = useQuery({
    ...animeQueries.episodes(id, anime),
    enabled: Boolean(anime),
  });
  const loading = animeQuery.isPending;
  const { isInList, toggle } = useWatchLater();
  const { isFollowing, toggleFollow, followedAnimeLoaded } =
    useAiringNotificationPreferences();
  const userRating = useAnimeRating(id);
  const [currentTime, setCurrentTime] = useState(0);
  const [reviewDraft, setReviewDraft] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('episodes');

  const reviewValue = reviewDraft ?? userRating.rating?.review ?? '';

  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(() => setFeedback(null), 2500);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  useEffect(() => {
    const updateCurrentTime = () =>
      setCurrentTime(Math.floor(Date.now() / 1000));
    const initialUpdate = window.setTimeout(updateCurrentTime, 0);
    const interval = window.setInterval(updateCurrentTime, 60_000);
    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  useEffect(() => {
    if (!posterOpen && !trailerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPosterOpen(false);
        setTrailerOpen(false);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [posterOpen, trailerOpen]);

  if (!loading && animeQuery.error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-300/10 bg-red-400/[0.04] p-5 text-sm text-red-200/80"
      >
        <p>{animeQuery.error.message}</p>
        <button
          type="button"
          onClick={() => void animeQuery.refetch()}
          disabled={animeQuery.isFetching}
          className="mt-3 rounded-md border border-white/10 px-3 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#49d77a] disabled:opacity-50"
        >
          {animeQuery.isFetching ? 'Tentando novamente…' : 'Tentar novamente'}
        </button>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="h-[420px] animate-pulse rounded-2xl bg-white/[0.035]" />
    );
  }
  if (!anime) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-8 text-sm text-white/55">
        Anime não encontrado.{' '}
        <Link to="/search" className="text-[#70e793] underline">
          Voltar ao catálogo
        </Link>
      </div>
    );
  }

  const image = getAnimeImage(anime);
  const title = resolveAnimeTitle(anime.title, titleLanguage);
  const episodesLoading = episodesQuery.isPending;
  const episodes = episodesQuery.data ?? [];
  const episodesRefreshing = episodesQuery.isFetching && episodes.length > 0;
  const episodesError = episodesQuery.error?.message ?? null;
  const retryEpisodeCatalog = () => void episodesQuery.refetch();
  return (
    <article className="w-full bg-[#111113]">
      <section
        className="relative flex w-full flex-col gap-1"
        style={
          {
            '--anime-accent': anime.color ?? '#6366f1',
          } as React.CSSProperties
        }
      >
        <div className="app-hero-bleed relative min-h-[436px] overflow-hidden pt-[81px] lg:min-h-0">
          {anime.banner && (
            <img
              src={anime.banner}
              alt=""
              className="absolute inset-0 size-full object-cover opacity-45 blur-[1px]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#111113]/90 via-[#111113]/55 to-[#111113]/15" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111113] via-[#111113]/45 to-transparent" />
          <div className="relative mx-auto flex min-h-[360px] w-full max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:min-h-0 lg:px-8 lg:pt-[68px] lg:pb-0">
            <div className="flex w-full items-start gap-3 pt-4 md:items-end md:gap-5 md:pt-8 lg:pt-0">
              {image && (
                <button
                  type="button"
                  onClick={() => setPosterOpen(true)}
                  aria-label={`Ampliar pôster de ${title}`}
                  className="group relative aspect-[2/3] h-[175px] w-[125px] shrink-0 cursor-zoom-in overflow-hidden rounded-md shadow-2xl shadow-black/60 md:h-[256px] md:w-[180px]"
                >
                  <img
                    src={image}
                    alt={title}
                    className="size-full object-cover"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/45 group-hover:opacity-100 group-focus-visible:bg-black/45 group-focus-visible:opacity-100">
                    <Maximize2 size={25} />
                  </span>
                </button>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-black/90 md:gap-3">
                  {anime.totalEpisodes != null && (
                    <span className="flex h-5 items-center rounded bg-[var(--anime-accent)] px-2 md:h-6 md:px-3.5 md:text-base">
                      {anime.totalEpisodes} EP
                    </span>
                  )}
                  <span className="flex h-5 items-center rounded bg-[var(--anime-accent)] px-2 md:h-6 md:px-3.5 md:text-base">
                    ANIME
                  </span>
                  {anime.isAdult && (
                    <span className="flex h-5 items-center rounded bg-red-500 px-2 text-white md:h-6 md:px-3.5 md:text-base">
                      18+
                    </span>
                  )}
                  {anime.type && (
                    <span className="flex h-5 items-center rounded bg-[var(--anime-accent)] px-2 md:h-6 md:px-3.5 md:text-base">
                      {anime.type}
                    </span>
                  )}
                  {anime.status && (
                    <span className="flex h-5 items-center rounded bg-[var(--anime-accent)] px-2 md:h-6 md:px-3.5 md:text-base">
                      {anime.status.replaceAll('_', ' ')}
                    </span>
                  )}
                  {(anime.season || anime.releaseDate) && (
                    <span className="flex h-5 items-center rounded bg-[var(--anime-accent)] px-2 capitalize md:h-6 md:px-3.5 md:text-base">
                      {anime.season?.toLowerCase()}
                      {anime.season && anime.releaseDate ? ' ' : ''}
                      {anime.releaseDate}
                    </span>
                  )}
                  {anime.rating != null && (
                    <span className="flex h-5 items-center rounded bg-white/80 px-2 md:h-6 md:px-3.5 md:text-base">
                      {anime.rating.toFixed(1)}
                    </span>
                  )}
                </div>
                {anime.title.native && (
                  <p className="mt-2 line-clamp-1 text-sm font-light text-white/60 md:text-lg">
                    {anime.title.native}
                  </p>
                )}
                <h1 className="mt-1 line-clamp-2 text-xl font-black leading-tight tracking-tight sm:text-3xl md:text-4xl">
                  {title}
                </h1>
                {anime.genres.length > 0 && (
                  <div className="mt-2 hidden flex-wrap gap-2 md:flex">
                    {anime.genres.map((genre) => (
                      <span
                        key={genre}
                        className="inline-flex h-7 items-center rounded-md bg-white/[0.1] px-3 text-xs font-medium text-white/85 md:text-sm"
                      >
                        {genre}
                      </span>
                    ))}
                  </div>
                )}
                <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-white/60 sm:text-sm">
                  {stripHtml(anime.description) || 'Sem sinopse disponível.'}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <div className="inline-flex h-10 items-center overflow-hidden rounded-md">
                    <Link
                      to="/watch/$id"
                      params={{ id: anime.id }}
                      className="inline-flex h-10 items-center gap-2 bg-[#49d77a] px-5 text-xs font-bold text-[#07110a] transition hover:bg-[#6ce995]"
                    >
                      <Play size={14} fill="currentColor" /> Assistir
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        void toggle(anime).catch(() =>
                          setFeedback(
                            'Não foi possível atualizar sua lista. Tente novamente.',
                          ),
                        )
                      }
                      aria-pressed={isInList(anime.id)}
                      aria-label={
                        isInList(anime.id)
                          ? 'Remover de Assistir Depois'
                          : 'Adicionar a Assistir Depois'
                      }
                      className="inline-flex h-10 w-11 items-center justify-center bg-white/75 text-black/80 transition hover:bg-white/90"
                    >
                      {isInList(anime.id) ? (
                        <BookmarkCheck size={17} />
                      ) : (
                        <Bookmark size={17} />
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={!followedAnimeLoaded}
                    onClick={() => {
                      void toggleFollow(anime)
                        .then((result) => {
                          const message =
                            result === 'limit'
                              ? 'Você pode acompanhar até 50 animes neste dispositivo.'
                              : result === 'added'
                                ? 'Anime adicionado a Acompanhar.'
                                : 'Anime removido de Acompanhar.';
                          setFeedback(message);
                          notifyActionFeedback({
                            tone: result === 'limit' ? 'warning' : 'success',
                            title:
                              result === 'limit'
                                ? 'Limite de acompanhamentos atingido'
                                : result === 'added'
                                  ? 'Anime adicionado a Acompanhar'
                                  : 'Anime removido de Acompanhar',
                            message,
                            animeId: anime.id,
                            posterUrl: anime.image,
                          });
                        })
                        .catch(() => {
                          const message =
                            'Não foi possível atualizar os animes acompanhados. Tente novamente.';
                          setFeedback(message);
                          notifyActionFeedback({
                            tone: 'error',
                            title: 'Não foi possível acompanhar este anime',
                            message,
                            animeId: anime.id,
                            posterUrl: anime.image,
                          });
                        });
                    }}
                    aria-pressed={isFollowing(anime.id)}
                    aria-label={
                      isFollowing(anime.id)
                        ? 'Parar de acompanhar episódios'
                        : 'Acompanhar novos episódios'
                    }
                    className="inline-flex h-10 w-11 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] text-white/80 transition hover:bg-white/[0.12] disabled:opacity-40"
                  >
                    {isFollowing(anime.id) ? (
                      <BellRing size={16} />
                    ) : (
                      <Bell size={16} />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={
                      userRating.rating
                        ? `Sua nota: ${userRating.rating.score}/10`
                        : 'Avaliar este anime'
                    }
                    onClick={() => {
                      setRatingError(null);
                      if (!userRating.isAuthenticated) {
                        const message =
                          'Entre para avaliar. Faça login nas configurações para salvar sua nota.';
                        setFeedback(message);
                        notifyActionFeedback({
                          tone: 'warning',
                          title: 'Entre para avaliar',
                          message,
                          animeId: anime.id,
                          posterUrl: anime.image,
                        });
                        return;
                      }
                      setRatingOpen(true);
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-md border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white/80 transition hover:bg-white/[0.12]"
                  >
                    <Star size={14} />
                    {userRating.rating
                      ? `${userRating.rating.score}/10`
                      : 'Avaliar'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const url = `app:run://anime/${encodeURIComponent(anime.id)}`;
                        if (navigator.share) {
                          await navigator.share({ title, text: url });
                          notifyActionFeedback({
                            tone: 'success',
                            title: 'Anime compartilhado',
                            message: `${title} foi compartilhado.`,
                            animeId: anime.id,
                            posterUrl: anime.image,
                          });
                        } else {
                          await navigator.clipboard.writeText(url);
                          setCopied(true);
                          setFeedback(
                            'Link copiado para a área de transferência.',
                          );
                          notifyActionFeedback({
                            tone: 'success',
                            title: 'Link copiado',
                            message: `O link de ${title} está na área de transferência.`,
                            animeId: anime.id,
                            posterUrl: anime.image,
                          });
                        }
                      } catch (cause) {
                        if (
                          cause instanceof DOMException &&
                          cause.name === 'AbortError'
                        ) {
                          const message = `${title} não foi compartilhado.`;
                          setFeedback('Compartilhamento cancelado.');
                          notifyActionFeedback({
                            tone: 'info',
                            title: 'Compartilhamento cancelado',
                            message,
                            animeId: anime.id,
                            posterUrl: anime.image,
                          });
                          return;
                        }
                        setFeedback(
                          'Não foi possível compartilhar. Verifique a permissão da área de transferência.',
                        );
                        notifyActionFeedback({
                          tone: 'error',
                          title: 'Não foi possível compartilhar',
                          message:
                            'O link não foi compartilhado. Verifique a permissão da área de transferência e tente novamente.',
                          animeId: anime.id,
                          posterUrl: anime.image,
                        });
                      }
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-md border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white/80 transition hover:bg-white/[0.12]"
                  >
                    {copied ? <Check size={14} /> : <Share2 size={14} />}
                    <span className="sr-only">
                      {copied ? 'Link copiado!' : 'Compartilhar'}
                    </span>
                  </button>
                  {anime.trailer?.site === 'youtube' &&
                  /^[\w-]{11}$/.test(anime.trailer.id) ? (
                    <button
                      type="button"
                      onClick={() => setTrailerOpen(true)}
                      aria-label="Assistir trailer"
                      className="inline-flex h-10 items-center gap-2 rounded-md border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white/80 transition hover:bg-white/[0.12]"
                    >
                      <Clapperboard size={14} />
                      <span className="sr-only">Assistir trailer</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      aria-label="Trailer indisponível"
                      className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-md border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white/35"
                    >
                      <Clapperboard size={14} />
                      <span className="sr-only">Trailer indisponível</span>
                    </button>
                  )}
                </div>
                {feedback && (
                  <p role="status" className="mt-2 text-xs text-white/70">
                    {feedback}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
        {anime.genres.length > 0 && (
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap gap-2 px-4 pb-5 md:hidden sm:px-6 lg:px-8">
            {anime.genres.map((genre) => (
              <span
                key={genre}
                className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-white/50"
              >
                {genre}
              </span>
            ))}
          </div>
        )}
        {anime.nextAiringEpisode && (
          <div className="mx-auto mt-4 w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#171719] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-white/65">
                  <Clock size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white/85">
                    Próximo episódio {anime.nextAiringEpisode.episode}
                  </p>
                  <p className="mt-0.5 text-xs text-white/45">
                    {new Date(
                      anime.nextAiringEpisode.airingAt * 1000,
                    ).toLocaleString('pt-BR', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                      timeZone: 'America/Sao_Paulo',
                    })}
                  </p>
                </div>
              </div>
              <p
                role="timer"
                aria-label={
                  currentTime > 0
                    ? `Próximo episódio em ${formatAiringCountdown(
                        anime.nextAiringEpisode.airingAt - currentTime,
                      )}`
                    : 'Calculando a estreia do próximo episódio'
                }
                className="text-sm font-bold text-[#70e793] sm:text-right"
              >
                {currentTime > 0
                  ? formatAiringCountdown(
                      anime.nextAiringEpisode.airingAt - currentTime,
                    )
                  : 'Calculando estreia…'}
              </p>
            </div>
          </div>
        )}
        <section>
          <div
            className={`mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 ${anime.nextAiringEpisode ? 'pt-4 pb-7' : 'py-7'}`}
          >
            <div
              role="tablist"
              aria-label="Informações do anime"
              className="mb-5 inline-flex gap-1 rounded-lg bg-white/[0.035] p-1"
            >
              {(
                [
                  ['episodes', 'Episódios'],
                  ['characters', 'Personagens'],
                  ['relations', 'Relações'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={detailTab === tab}
                  onClick={() => setDetailTab(tab)}
                  className={`rounded-md px-4 py-2 text-xs font-semibold transition ${detailTab === tab ? 'bg-white/[0.07] text-white' : 'text-white/45 hover:text-white/75'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {detailTab === 'episodes' && (
              <AnimeEpisodeList
                key={anime.id}
                animeId={anime.id}
                episodes={episodes}
                loading={episodesLoading}
                refreshing={episodesRefreshing}
                error={episodesError}
                onRetry={retryEpisodeCatalog}
              />
            )}
            {detailTab === 'characters' && (
              <AnimeCharacterCarousel characters={anime.characters} />
            )}
            {detailTab === 'relations' && (
              <AnimeRelationsGrid
                relations={anime.relations}
                titleLanguage={titleLanguage}
              />
            )}
          </div>
        </section>
        {anime.recommendations.length > 0 && (
          <section className="border-t border-white/[0.07]">
            <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6 lg:px-8">
              <h2 className="mb-5 text-sm font-bold">
                Você também pode gostar
              </h2>
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-6">
                {anime.recommendations.map((recommendation) => (
                  <AnimeCard key={recommendation.id} anime={recommendation} />
                ))}
              </div>
            </div>
          </section>
        )}
      </section>
      {posterOpen && image && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-6 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPosterOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Pôster de ${title}`}
            className="relative flex max-h-[92vh] max-w-[min(92vw,52rem)] items-center justify-center"
          >
            <button
              type="button"
              onClick={() => setPosterOpen(false)}
              aria-label="Fechar imagem ampliada"
              className="absolute -top-12 right-0 grid size-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <X size={19} />
            </button>
            <img
              src={image}
              alt={title}
              className="max-h-[88vh] max-w-full rounded-md object-contain shadow-2xl"
            />
          </section>
        </div>
      )}
      {trailerOpen && anime.trailer?.site === 'youtube' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm sm:p-8"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setTrailerOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Trailer de ${title}`}
            className="relative w-full max-w-5xl"
          >
            <button
              type="button"
              onClick={() => setTrailerOpen(false)}
              aria-label="Fechar trailer"
              className="absolute -top-12 right-0 grid size-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <X size={19} />
            </button>
            <div className="aspect-video w-full overflow-hidden rounded-lg bg-black shadow-2xl">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(anime.trailer.id)}?autoplay=1&rel=0&modestbranding=1`}
                title={`Trailer de ${title}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="size-full"
              />
            </div>
          </section>
        </div>
      )}
      {ratingOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRatingOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="rating-title"
            className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#151518] p-5 shadow-2xl sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="rating-title" className="text-base font-bold">
                  Minha avaliação
                </h2>
                <p className="mt-1 text-xs text-white/45">
                  Sua nota e comentário ficam salvos na sua biblioteca.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRatingOpen(false)}
                aria-label="Fechar avaliação"
                className="text-xl leading-none text-white/50 hover:text-white"
              >
                ×
              </button>
            </div>
            {userRating.isAuthenticated ? (
              <>
                <div
                  className="grid grid-cols-5 gap-2 sm:grid-cols-10"
                  role="group"
                  aria-label="Nota de 1 a 10"
                >
                  {Array.from({ length: 10 }, (_, index) => index + 1).map(
                    (score) => (
                      <button
                        key={score}
                        type="button"
                        disabled={userRating.busy}
                        aria-pressed={userRating.rating?.score === score}
                        onClick={() => {
                          setRatingError(null);
                          void userRating
                            .save(score, reviewValue)
                            .catch(() =>
                              setRatingError(
                                'Não foi possível salvar sua avaliação. Verifique a conexão e tente novamente.',
                              ),
                            );
                        }}
                        className={`h-10 rounded-lg text-sm font-bold transition ${userRating.rating?.score === score ? 'bg-[#49d77a] text-[#07110a]' : 'border border-white/[0.08] bg-white/[0.04] text-white/70 hover:bg-white/[0.08]'}`}
                      >
                        {score}
                      </button>
                    ),
                  )}
                </div>
                <label className="mt-5 block text-xs font-semibold text-white/70">
                  Comentário{' '}
                  <span className="font-normal text-white/35">(opcional)</span>
                  <textarea
                    value={reviewValue}
                    maxLength={2000}
                    onChange={(event) => setReviewDraft(event.target.value)}
                    placeholder="O que achou deste anime?"
                    className="mt-2 min-h-24 w-full resize-y rounded-xl border border-white/10 bg-black/20 p-3 text-sm font-normal text-white/80 outline-none placeholder:text-white/30 focus:border-[#49d77a]/40"
                  />
                </label>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={!userRating.rating || userRating.busy}
                    onClick={() => {
                      setRatingError(null);
                      void userRating
                        .save(userRating.rating!.score, reviewValue)
                        .then(() => setRatingOpen(false))
                        .catch(() =>
                          setRatingError(
                            'Não foi possível salvar sua avaliação. Verifique a conexão e tente novamente.',
                          ),
                        );
                    }}
                    className="rounded-lg bg-[#49d77a] px-4 py-2 text-xs font-bold text-[#07110a] disabled:opacity-40"
                  >
                    Salvar avaliação
                  </button>
                  {userRating.rating && (
                    <button
                      type="button"
                      disabled={userRating.busy}
                      onClick={() => {
                        void userRating
                          .clear()
                          .then(() => {
                            setReviewDraft('');
                            setRatingOpen(false);
                          })
                          .catch(() =>
                            setRatingError(
                              'Não foi possível remover sua avaliação. Tente novamente.',
                            ),
                          );
                      }}
                      className="px-2 py-2 text-xs font-semibold text-white/45 hover:text-white/75"
                    >
                      Remover avaliação
                    </button>
                  )}
                  {ratingError && (
                    <p role="alert" className="text-xs text-red-300">
                      {ratingError}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <p className="rounded-lg bg-white/[0.035] p-4 text-sm text-white/60">
                  Entre na conta nas configurações para avaliar e sincronizar.
                </p>
                <Link
                  to="/settings"
                  onClick={() => setRatingOpen(false)}
                  className="inline-flex rounded-lg bg-[#49d77a] px-4 py-2 text-xs font-bold text-[#07110a]"
                >
                  Abrir configurações
                </Link>
              </div>
            )}
          </section>
        </div>
      )}
    </article>
  );
}

function formatAiringCountdown(seconds: number): string {
  const remaining = Math.max(0, Math.floor(seconds));
  const days = Math.floor(remaining / 86_400);
  const hours = Math.floor((remaining % 86_400) / 3_600);
  const minutes = Math.floor((remaining % 3_600) / 60);

  if (days > 0) return `${days} dia${days === 1 ? '' : 's'} e ${hours} h`;
  if (hours > 0) return `${hours} h e ${minutes} min`;
  if (minutes > 0) return `${minutes} min`;
  return 'em breve';
}
