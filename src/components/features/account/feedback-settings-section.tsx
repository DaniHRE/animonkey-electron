import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, FormEvent, KeyboardEvent } from 'react';
import type {
  AccountSession,
  FeedbackFunctionalArea,
  FeedbackSubmissionRecord,
  FeedbackSubmissionStatus,
  FeedbackSubmissionType,
} from '@/types/account';
import { notifyActionFeedback } from '@/lib/action-feedback';
import {
  encodeFeedbackImage,
  isFeedbackImageType,
  MAX_FEEDBACK_IMAGE_BYTES,
} from '@/lib/feedback-attachment';

const feedbackAreas: Array<{
  value: FeedbackFunctionalArea;
  label: string;
}> = [
  { value: 'discovery', label: 'Descoberta e busca' },
  { value: 'catalog', label: 'Catálogo e informações' },
  { value: 'player', label: 'Player e episódios' },
  { value: 'library', label: 'Biblioteca e histórico' },
  { value: 'account', label: 'Conta e sincronização' },
  { value: 'notifications', label: 'Notificações' },
  { value: 'interface', label: 'Interface e navegação' },
  { value: 'other', label: 'Outro' },
];

function getFeedbackStatusLabel(status: FeedbackSubmissionStatus): string {
  if (status === 'read') return 'Lido';
  if (status === 'in_progress') return 'Em implementação';
  return 'Enviado';
}

function formatFeedbackDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Data indisponível'
    : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(date);
}

interface FeedbackSettingsSectionProps {
  active: boolean;
  session: AccountSession | null;
  onOpenAccount: () => void;
}

export function FeedbackSettingsSection({
  active,
  session,
  onOpenAccount,
}: FeedbackSettingsSectionProps) {
  const [type, setType] = useState<FeedbackSubmissionType>('suggestion');
  const [area, setArea] = useState<FeedbackFunctionalArea>('discovery');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [consented, setConsented] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<string | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<FeedbackSubmissionRecord[]>(
    [],
  );
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editArea, setEditArea] = useState<FeedbackFunctionalArea>('other');
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [activeView, setActiveView] = useState<'new' | 'mine'>('new');
  const attachmentPreviewRef = useRef<string | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (attachmentPreviewRef.current) {
        URL.revokeObjectURL(attachmentPreviewRef.current);
      }
    },
    [],
  );

  const userId = session?.user.id;
  const historyLoading = Boolean(active && userId && loadedUserId !== userId);
  const visibleSubmissions = loadedUserId === userId ? submissions : [];
  const visibleHistoryError = loadedUserId === userId ? historyError : null;

  useEffect(() => {
    if (!active || !userId) return;
    let current = true;
    void window.animonkey.account
      .listFeedbackSubmissions()
      .then((items) => {
        if (current) {
          setSubmissions(items);
          setHistoryError(null);
          setLoadedUserId(userId);
        }
      })
      .catch((cause: unknown) => {
        if (current) {
          setSubmissions([]);
          setHistoryError(
            cause instanceof Error
              ? cause.message
              : 'Não foi possível carregar seus feedbacks.',
          );
          setLoadedUserId(userId);
        }
      });
    return () => {
      current = false;
    };
  }, [active, historyRevision, userId]);

  const handleAttachmentChange = (file: File | null) => {
    setError(null);
    if (!file) {
      if (attachmentPreviewRef.current) {
        URL.revokeObjectURL(attachmentPreviewRef.current);
        attachmentPreviewRef.current = null;
      }
      setAttachmentPreview(null);
      setAttachment(null);
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
      return;
    }
    if (!isFeedbackImageType(file.type)) {
      if (attachmentPreviewRef.current) {
        URL.revokeObjectURL(attachmentPreviewRef.current);
        attachmentPreviewRef.current = null;
      }
      setAttachmentPreview(null);
      setAttachment(null);
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
      setError('Escolha uma imagem JPEG, PNG ou WebP.');
      return;
    }
    if (file.size < 1 || file.size > MAX_FEEDBACK_IMAGE_BYTES) {
      if (attachmentPreviewRef.current) {
        URL.revokeObjectURL(attachmentPreviewRef.current);
        attachmentPreviewRef.current = null;
      }
      setAttachmentPreview(null);
      setAttachment(null);
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
      setError('A imagem deve ter até 2 MiB.');
      return;
    }
    if (attachmentPreviewRef.current) {
      URL.revokeObjectURL(attachmentPreviewRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    attachmentPreviewRef.current = previewUrl;
    setAttachmentPreview(previewUrl);
    setAttachment(file);
  };

  const handlePasteImage = (event: ClipboardEvent<HTMLFormElement>) => {
    if (submitting) return;
    const file = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .find((item): item is File => item !== null);
    if (!file) return;

    event.preventDefault();
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    handleAttachmentChange(file);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session || !consented || submitting) return;

    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const encodedAttachment = attachment
        ? await encodeFeedbackImage(attachment)
        : undefined;
      await window.animonkey.account.submitFeedback({
        type,
        area,
        title,
        description,
        consentVersion: 'feedback-v2',
        ...(encodedAttachment ? { attachment: encodedAttachment } : {}),
      });
      setTitle('');
      setDescription('');
      handleAttachmentChange(null);
      setConsented(false);
      setMessage(
        'Feedback enviado. Obrigado por ajudar a melhorar o Animonkey.',
      );
      setLoadedUserId(null);
      setHistoryRevision((revision) => revision + 1);
      setActiveView('mine');
      notifyActionFeedback({
        tone: 'success',
        title: 'Feedback enviado',
        message: 'Obrigado por ajudar a melhorar o Animonkey.',
      });
    } catch (cause) {
      const errorMessage =
        cause instanceof Error
          ? cause.message
          : 'Não foi possível enviar o feedback.';
      setError(errorMessage);
      notifyActionFeedback({
        tone: 'error',
        title: 'Não foi possível enviar o feedback',
        message: errorMessage,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentView: 'new' | 'mine',
  ) => {
    if (
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return;
    }
    event.preventDefault();
    const nextView =
      event.key === 'Home'
        ? 'new'
        : event.key === 'End'
          ? 'mine'
          : currentView === 'new'
            ? 'mine'
            : 'new';
    setActiveView(nextView);
    document.getElementById(`feedback-tab-${nextView}`)?.focus();
  };

  return (
    <section
      id="settings-panel-feedback"
      role="tabpanel"
      aria-labelledby="settings-tab-feedback"
      tabIndex={0}
      hidden={!active}
      className="min-w-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#49d77a]"
    >
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Feedback
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55">
          Envie uma sugestão ou acompanhe seus envios.
        </p>
      </header>

      {!session ? (
        <section className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-5">
          <h2 className="text-sm font-bold">
            Entre na sua conta para continuar
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/50">
            O envio fica associado ao identificador da conta para limitar abuso.
          </p>
          <button
            type="button"
            onClick={onOpenAccount}
            className="mt-4 min-h-10 rounded-lg bg-[#49d77a] px-4 text-sm font-bold text-[#0b120d] transition-colors hover:bg-[#70e793] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e793]"
          >
            Abrir conta
          </button>
        </section>
      ) : (
        <>
          <div
            role="tablist"
            aria-label="Feedback"
            className="mb-5 flex w-fit gap-1 rounded-lg border border-white/[0.08] bg-white/[0.025] p-1"
          >
            {(
              [
                ['new', 'Novo feedback'],
                ['mine', 'Meus feedbacks'],
              ] as const
            ).map(([view, label]) => (
              <button
                key={view}
                id={`feedback-tab-${view}`}
                type="button"
                role="tab"
                aria-selected={activeView === view}
                aria-controls={`feedback-panel-${view}`}
                tabIndex={activeView === view ? 0 : -1}
                onClick={() => setActiveView(view)}
                onKeyDown={(event) => handleViewKeyDown(event, view)}
                className={`min-h-10 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#49d77a] ${activeView === view ? 'bg-white/[0.09] text-white' : 'text-white/55 hover:text-white/85'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            id="feedback-panel-new"
            role="tabpanel"
            aria-labelledby="feedback-tab-new"
            hidden={activeView !== 'new'}
            tabIndex={0}
            className="outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#49d77a]"
          >
            <form
              onSubmit={handleSubmit}
              onPaste={handlePasteImage}
              className="flex max-w-3xl flex-col gap-5 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-6"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm font-semibold">
                  Tipo
                  <select
                    value={type}
                    onChange={(event) =>
                      setType(event.target.value as FeedbackSubmissionType)
                    }
                    className="min-h-11 rounded-lg border border-white/[0.1] bg-[#17191d] px-3 text-sm text-white outline-none focus-visible:border-[#49d77a] focus-visible:ring-2 focus-visible:ring-[#49d77a]/30"
                  >
                    <option value="suggestion">Sugestão</option>
                    <option value="bug_report">Report de problema</option>
                  </select>
                </label>
                <label className="flex flex-col gap-2 text-sm font-semibold">
                  Área
                  <select
                    value={area}
                    onChange={(event) =>
                      setArea(event.target.value as FeedbackFunctionalArea)
                    }
                    className="min-h-11 rounded-lg border border-white/[0.1] bg-[#17191d] px-3 text-sm text-white outline-none focus-visible:border-[#49d77a] focus-visible:ring-2 focus-visible:ring-[#49d77a]/30"
                  >
                    {feedbackAreas.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-2 text-sm font-semibold">
                Título
                <input
                  required
                  maxLength={120}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  autoComplete="off"
                  className="min-h-11 rounded-lg border border-white/[0.1] bg-[#17191d] px-3 text-sm font-normal text-white outline-none placeholder:text-white/30 focus-visible:border-[#49d77a] focus-visible:ring-2 focus-visible:ring-[#49d77a]/30"
                  placeholder="Resuma a sugestão ou o problema"
                />
                <span className="text-right text-xs font-normal text-white/35">
                  {title.length}/120
                </span>
              </label>

              <label className="flex flex-col gap-2 text-sm font-semibold">
                Descrição
                <textarea
                  required
                  maxLength={2000}
                  minLength={1}
                  rows={7}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="resize-y rounded-lg border border-white/[0.1] bg-[#17191d] px-3 py-3 text-sm font-normal leading-relaxed text-white outline-none placeholder:text-white/30 focus-visible:border-[#49d77a] focus-visible:ring-2 focus-visible:ring-[#49d77a]/30"
                  placeholder="Explique a ideia ou os passos para reproduzir o problema"
                />
                <span className="text-right text-xs font-normal text-white/35">
                  {description.length}/2000
                </span>
              </label>

              <div className="flex flex-col gap-2 text-sm font-semibold">
                <label htmlFor="feedback-image">Imagem opcional</label>
                <input
                  ref={attachmentInputRef}
                  id="feedback-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={submitting}
                  onChange={(event) =>
                    handleAttachmentChange(
                      event.currentTarget.files?.[0] ?? null,
                    )
                  }
                  className="block w-full text-sm font-normal text-white/65 file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:text-sm file:font-semibold file:text-white hover:file:bg-white/15"
                />
                <p className="text-xs font-normal leading-relaxed text-white/45">
                  JPEG, PNG ou WebP, até 2 MiB. A imagem será guardada com o
                  feedback e apagada junto com ele após 180 dias. Você também
                  pode colar uma imagem aqui com Ctrl+V ou ⌘+V.
                </p>
                {attachment && attachmentPreview && (
                  <div className="flex items-center gap-3 rounded-lg border border-white/10 p-3">
                    <img
                      src={attachmentPreview}
                      alt="Prévia da imagem anexada"
                      className="size-16 rounded-md object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {attachment.name}
                      </p>
                      <p className="text-xs font-normal text-white/45">
                        {(attachment.size / 1024).toFixed(0)} KiB
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleAttachmentChange(null)}
                      className="min-h-9 rounded-md px-3 text-xs font-semibold text-white/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#70e793]"
                    >
                      Remover
                    </button>
                  </div>
                )}
              </div>

              <p className="text-xs leading-relaxed text-white/45">
                O envio guarda o identificador da conta, tipo, área, título,
                descrição, estado de análise, registro do consentimento e, se
                você anexar, uma imagem. A equipe pode revisar e transformar o
                envio em uma Issue do projeto para planejar correções; a Issue
                não inclui identificadores da sua conta e fica visível a quem
                tem acesso ao repositório. Os registros são apagados após 180
                dias e aparecem na exportação da conta. Não inclua senhas,
                tokens, dados pessoais nem URLs de streams.
              </p>

              <label className="flex items-start gap-3 text-sm leading-relaxed text-white/70">
                <input
                  type="checkbox"
                  required
                  checked={consented}
                  onChange={(event) => setConsented(event.target.checked)}
                  className="mt-1 size-4 shrink-0 accent-[#49d77a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e793]"
                />
                <span>
                  Concordo em enviar esses dados à equipe do Animonkey para
                  análise e triagem, incluindo a possibilidade de uma versão
                  revisada ser registrada como Issue no repositório do projeto.
                </span>
              </label>

              {message && (
                <p role="status" className="text-sm text-[#70e793]">
                  {message}
                </p>
              )}
              {error && (
                <p role="alert" className="text-sm text-red-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !consented}
                className="min-h-11 self-start rounded-lg bg-[#49d77a] px-5 text-sm font-bold text-[#0b120d] transition-colors hover:bg-[#70e793] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e793] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Enviando…' : 'Enviar feedback'}
              </button>
            </form>
          </div>
          <section
            id="feedback-panel-mine"
            role="tabpanel"
            aria-labelledby="feedback-tab-mine"
            hidden={activeView !== 'mine'}
            tabIndex={0}
            className="max-w-3xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#49d77a]"
          >
            <header className="mb-4">
              <h2 id="feedback-history-title" className="text-lg font-semibold">
                Meus feedbacks
              </h2>
              <p className="mt-1 text-sm text-white/55">
                Acompanhe o status e edite envios ainda não lidos.
              </p>
            </header>
            {historyLoading && (
              <p role="status" className="text-sm text-white/50">
                Carregando seus feedbacks…
              </p>
            )}
            {visibleHistoryError && (
              <p role="alert" className="mb-3 text-sm text-red-300">
                {visibleHistoryError}
              </p>
            )}
            {!historyLoading &&
              !visibleHistoryError &&
              visibleSubmissions.length === 0 && (
                <p className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 text-sm text-white/50">
                  Você ainda não enviou feedbacks.
                </p>
              )}
            <div className="flex flex-col gap-3">
              {!historyLoading &&
                visibleSubmissions.map((submission) => (
                  <article
                    key={submission.id}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-semibold text-white/90">
                        {submission.title}
                      </h3>
                      <span className="rounded-full border border-[#49d77a]/25 bg-[#49d77a]/10 px-3 py-1 text-xs font-semibold text-[#8aefa9]">
                        {getFeedbackStatusLabel(submission.status)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-white/40">
                      {feedbackAreas.find(
                        (area) => area.value === submission.area,
                      )?.label ?? 'Outro'}
                      {' · '}
                      {formatFeedbackDate(submission.createdAt)}
                    </p>
                    {editingId === submission.id ? (
                      <div className="mt-4 flex flex-col gap-3">
                        <label className="flex flex-col gap-2 text-sm font-semibold">
                          Área
                          <select
                            value={editArea}
                            onChange={(event) =>
                              setEditArea(
                                event.target.value as FeedbackFunctionalArea,
                              )
                            }
                            className="min-h-10 rounded-lg border border-white/10 bg-[#17191d] px-3 text-sm text-white outline-none focus-visible:border-[#49d77a] focus-visible:ring-2 focus-visible:ring-[#49d77a]/30"
                          >
                            {feedbackAreas.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-2 text-sm font-semibold">
                          Título
                          <input
                            required
                            maxLength={120}
                            value={editTitle}
                            onChange={(event) =>
                              setEditTitle(event.target.value)
                            }
                            className="min-h-10 rounded-lg border border-white/10 bg-[#17191d] px-3 text-sm font-normal text-white outline-none focus-visible:border-[#49d77a] focus-visible:ring-2 focus-visible:ring-[#49d77a]/30"
                          />
                        </label>
                        <label className="flex flex-col gap-2 text-sm font-semibold">
                          Descrição
                          <textarea
                            required
                            maxLength={2000}
                            rows={5}
                            value={editDescription}
                            onChange={(event) =>
                              setEditDescription(event.target.value)
                            }
                            className="resize-y rounded-lg border border-white/10 bg-[#17191d] px-3 py-3 text-sm font-normal leading-relaxed text-white outline-none focus-visible:border-[#49d77a] focus-visible:ring-2 focus-visible:ring-[#49d77a]/30"
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => {
                              setEditingId(null);
                              setHistoryError(null);
                            }}
                            className="min-h-10 rounded-lg border border-white/10 px-4 text-sm font-semibold text-white/75 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e793] disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={
                              savingEdit ||
                              !editTitle.trim() ||
                              !editDescription.trim()
                            }
                            onClick={() => {
                              setSavingEdit(true);
                              setHistoryError(null);
                              void window.animonkey.account
                                .updateFeedbackSubmission({
                                  id: submission.id,
                                  area: editArea,
                                  title: editTitle,
                                  description: editDescription,
                                })
                                .then((updated) => {
                                  setSubmissions((current) =>
                                    current.map((item) =>
                                      item.id === updated.id ? updated : item,
                                    ),
                                  );
                                  setEditingId(null);
                                })
                                .catch((cause: unknown) => {
                                  setHistoryError(
                                    cause instanceof Error
                                      ? cause.message
                                      : 'Não foi possível atualizar o feedback.',
                                  );
                                })
                                .finally(() => setSavingEdit(false));
                            }}
                            className="min-h-10 rounded-lg bg-[#49d77a] px-4 text-sm font-bold text-[#0b120d] hover:bg-[#70e793] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e793] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {savingEdit ? 'Salvando…' : 'Salvar alterações'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/65">
                          {submission.description}
                        </p>
                        {submission.status === 'submitted' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(submission.id);
                              setEditArea(submission.area);
                              setEditTitle(submission.title);
                              setEditDescription(submission.description);
                              setHistoryError(null);
                            }}
                            className="mt-3 min-h-9 rounded-lg border border-white/10 px-3 text-sm font-semibold text-white/75 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70e793]"
                          >
                            Editar
                          </button>
                        )}
                      </>
                    )}
                  </article>
                ))}
            </div>
          </section>
        </>
      )}
    </section>
  );
}
