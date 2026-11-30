import { BookOpen, CheckCircle2, Layers, ListChecks, Plus, Sparkles, Youtube } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionPointsSection } from './components/ActionPointsSection.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { CopyButton } from './components/CopyButton.tsx';
import { DerivedContentStudio } from './components/DerivedContentStudio.tsx';
import { type DbConnectionInfo, HistoryDrawer } from './components/HistoryDrawer.tsx';
import { KeyPointsJourney } from './components/KeyPointsJourney.tsx';
import { ResultsSkeleton } from './components/ResultsSkeleton.tsx';
import { TopBar } from './components/TopBar.tsx';
import { TranscriptInputPanel } from './components/TranscriptInputPanel.tsx';
import { SAMPLE_TRANSCRIPTS, type SampleTranscript } from './data/sampleTranscripts.ts';
import type {
  AuthSessionPayload,
  SavedAnalysisEntry,
  VideoAnalysisResult,
} from './types/analysis.ts';
import { formatFullReportMarkdown, getCategoryLabelPt } from './utils/formatters.ts';

type ResultTab = 'summary' | 'actions' | 'ideas';

interface AnalyzeApiResponse extends VideoAnalysisResult {
  savedEntry?: SavedAnalysisEntry;
  persistence?: {
    saved: boolean;
    status: DbConnectionInfo;
  };
}

export default function App() {
  // Keep Supabase auth session strictly in React memory (never localStorage/sessionStorage)
  const [session, setSession] = useState<AuthSessionPayload | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const sessionRef = useRef<AuthSessionPayload | null>(null);
  sessionRef.current = session;

  const [videoUrlOrTitle, setVideoUrlOrTitle] = useState('');
  const [transcriptText, setTranscriptText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);
  const [activeTitle, setActiveTitle] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ResultTab>('summary');
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const [history, setHistory] = useState<SavedAnalysisEntry[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const [dbStatus, setDbStatus] = useState<DbConnectionInfo | null>(null);
  const [isSyncingDb, setIsSyncingDb] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const clearWorkspaceState = useCallback(() => {
    setVideoUrlOrTitle('');
    setTranscriptText('');
    setAnalysis(null);
    setActiveTitle('');
    setActiveHistoryId(null);
    setCompletedSteps([]);
    setHistory([]);
    setDbStatus(null);
    setErrorMessage(null);
    setIsHistoryOpen(false);
    setActiveTab('summary');
  }, []);

  const authorizedFetch = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const current = sessionRef.current;
      if (!current?.accessToken) {
        return new Response(
          JSON.stringify({
            error: 'Autenticação obrigatória. Faça login na sua conta para continuar.',
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        );
      }

      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${current.accessToken}`);

      let response = await fetch(input, { ...init, headers });

      if (response.status === 401 && current.refreshToken) {
        const refreshResp = await fetch('/api/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
        });

        if (refreshResp.ok) {
          const refreshed = (await refreshResp.json()) as AuthSessionPayload;
          if (refreshed.accessToken && refreshed.user) {
            sessionRef.current = refreshed;
            setSession(refreshed);
            const retryHeaders = new Headers(init.headers);
            retryHeaders.set('Authorization', `Bearer ${refreshed.accessToken}`);
            response = await fetch(input, { ...init, headers: retryHeaders });
            return response;
          }
        }

        // Refresh failed: expire session cleanly
        sessionRef.current = null;
        setSession(null);
        clearWorkspaceState();
        setSessionNotice('Sua sessão expirou. Faça login novamente para continuar.');
      } else if (response.status === 401) {
        sessionRef.current = null;
        setSession(null);
        clearWorkspaceState();
        setSessionNotice('Sua sessão expirou. Faça login novamente para continuar.');
      }

      return response;
    },
    [clearWorkspaceState],
  );

  const syncFromSupabase = useCallback(async () => {
    if (!sessionRef.current?.accessToken) return;
    setIsSyncingDb(true);
    try {
      const response = await authorizedFetch('/api/analyses');
      if (!response.ok) return;
      const data = (await response.json()) as {
        items?: SavedAnalysisEntry[];
        status?: DbConnectionInfo;
      };
      if (data.status) {
        setDbStatus(data.status);
      }
      if (data.status?.tableReady && Array.isArray(data.items)) {
        setHistory(data.items);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setIsSyncingDb(false);
    }
  }, [authorizedFetch]);

  useEffect(() => {
    if (session?.accessToken) {
      void syncFromSupabase();
    }
  }, [session?.accessToken, syncFromSupabase]);

  const showActionPointsTab = Boolean(
    analysis &&
      analysis.video_classification.is_educational_or_informational &&
      analysis.action_points.length > 0,
  );

  useEffect(() => {
    if (!showActionPointsTab && activeTab === 'actions') {
      setActiveTab('summary');
    }
  }, [showActionPointsTab, activeTab]);

  function notifyToast(message: string) {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 2400);
  }

  function notifyCopied(label: string) {
    notifyToast(`${label} copiado para a área de transferência.`);
  }

  function handleAuthenticated(newSession: AuthSessionPayload) {
    sessionRef.current = newSession;
    setSession(newSession);
    setSessionNotice(null);
    notifyToast(`Bem-vindo(a), ${newSession.user.fullName || newSession.user.email}.`);
  }

  async function handleSignOut() {
    const token = sessionRef.current?.accessToken;
    sessionRef.current = null;
    setSession(null);
    setSessionNotice(null);
    clearWorkspaceState();

    if (token) {
      void fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
  }

  function handleFocusAuth() {
    const emailInput = document.getElementById('auth-email');
    if (emailInput) {
      emailInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      emailInput.focus();
    }
  }

  async function runAnalysis(textToAnalyze: string, titleContext: string) {
    if (!sessionRef.current?.accessToken) {
      setErrorMessage('Faça login na sua conta para gerar insights.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await authorizedFetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript_text: textToAnalyze,
          video_url_or_title: titleContext,
        }),
      });

      const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
      const isJson = /^application\/(?:json|[^;\s]+\+json)(?:\s*;|$)/.test(contentType);
      const payload = isJson
        ? (await response.json().catch(() => null)) as (AnalyzeApiResponse & { error?: string }) | null
        : null;

      if (!response.ok) {
        if (typeof payload?.error === 'string' && payload.error.trim()) {
          throw new Error(payload.error);
        }

        if (response.status === 504) {
          throw new Error('A análise demorou mais do que o esperado. Tente novamente.');
        }

        throw new Error('Não foi possível analisar a transcrição agora. Tente novamente.');
      }

      if (
        !payload?.video_classification ||
        !Array.isArray(payload.summary_10_key_points) ||
        !Array.isArray(payload.action_points) ||
        !payload.derived_content_ideas
      ) {
        throw new Error('A análise retornou uma resposta inválida. Tente novamente.');
      }

      if (payload.persistence?.status) {
        setDbStatus(payload.persistence.status);
      }

      const result: VideoAnalysisResult = {
        video_classification: payload.video_classification,
        summary_10_key_points: payload.summary_10_key_points,
        action_points: payload.action_points,
        derived_content_ideas: payload.derived_content_ideas,
      };

      const resolvedTitle = titleContext.trim() || result.video_classification.detected_topic;
      const newEntry: SavedAnalysisEntry = payload.savedEntry ?? {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        videoUrlOrTitle: resolvedTitle,
        transcriptExcerpt: textToAnalyze.trim().slice(0, 140),
        transcriptLength: textToAnalyze.trim().length,
        result,
        completedSteps: [],
      };

      setAnalysis(result);
      setActiveTitle(resolvedTitle);
      setActiveTab('summary');
      setCompletedSteps([]);
      setActiveHistoryId(newEntry.id);
      setHistory((prev) =>
        [newEntry, ...prev.filter((item) => item.id !== newEntry.id)].slice(0, 30),
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Ocorreu um erro inesperado ao analisar o texto.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit() {
    if (!session?.accessToken) {
      setErrorMessage('Faça login na sua conta antes de analisar uma transcrição.');
      return;
    }
    if (transcriptText.trim().length < 80) {
      setErrorMessage(
        'Cole uma transcrição com pelo menos 80 caracteres para extrair os 10 pontos-chave.',
      );
      return;
    }
    void runAnalysis(transcriptText, videoUrlOrTitle);
  }

  function handleLoadSample(sample: SampleTranscript) {
    if (!session?.accessToken) return;
    setVideoUrlOrTitle(sample.videoUrlOrTitle);
    setTranscriptText(sample.transcriptText);
    setErrorMessage(null);
    void runAnalysis(sample.transcriptText, sample.videoUrlOrTitle);
  }

  function handleClearInput() {
    setVideoUrlOrTitle('');
    setTranscriptText('');
    setErrorMessage(null);
  }

  function handleResetWorkspace() {
    setVideoUrlOrTitle('');
    setTranscriptText('');
    setAnalysis(null);
    setActiveTitle('');
    setActiveHistoryId(null);
    setCompletedSteps([]);
    setErrorMessage(null);
    setActiveTab('summary');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleToggleActionStep(step: number) {
    const next = completedSteps.includes(step)
      ? completedSteps.filter((s) => s !== step)
      : [...completedSteps, step];

    setCompletedSteps(next);

    if (activeHistoryId) {
      setHistory((hist) =>
        hist.map((entry) =>
          entry.id === activeHistoryId ? { ...entry, completedSteps: next } : entry,
        ),
      );

      if (dbStatus?.tableReady && sessionRef.current?.accessToken) {
        void authorizedFetch(`/api/analyses/${encodeURIComponent(activeHistoryId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ completedSteps: next }),
        }).catch(() => undefined);
      }
    }
  }

  function handleSelectHistoryEntry(entry: SavedAnalysisEntry) {
    setVideoUrlOrTitle(entry.videoUrlOrTitle);
    setAnalysis(entry.result);
    setActiveTitle(entry.videoUrlOrTitle);
    setCompletedSteps(entry.completedSteps ?? []);
    setActiveHistoryId(entry.id);
    setActiveTab('summary');
    setErrorMessage(null);
  }

  function handleDeleteHistoryEntry(id: string) {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (activeHistoryId === id) {
      setActiveHistoryId(null);
    }

    if (dbStatus?.tableReady && sessionRef.current?.accessToken) {
      void authorizedFetch(`/api/analyses/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(() => undefined);
    }
  }

  function handleNavigateSection(section: 'summary' | 'ideas' | 'samples') {
    if (section === 'samples') {
      document.getElementById('samples-anchor')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (analysis) {
      setActiveTab(section);
      document.getElementById('results-workspace')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById('transcript-textarea')?.focus();
    }
  }

  const fullMarkdown = useMemo(
    () => (analysis ? formatFullReportMarkdown(analysis, activeTitle) : ''),
    [analysis, activeTitle],
  );

  const totalDerivedCount = analysis
    ? analysis.derived_content_ideas.short_videos.length +
      analysis.derived_content_ideas.blog_posts.length +
      analysis.derived_content_ideas.social_media_posts.length
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        user={session?.user ?? null}
        hasResult={Boolean(analysis)}
        historyCount={history.length}
        onNavigateSection={handleNavigateSection}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onResetWorkspace={handleResetWorkspace}
        onFocusAuth={handleFocusAuth}
        onSignOut={() => void handleSignOut()}
      />

      {!session ? (
        <main>
          <AuthGate onAuthenticated={handleAuthenticated} sessionNotice={sessionNotice} />
        </main>
      ) : (
        <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-3xl">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
                Extraia 10 pontos-chave, passos práticos e novos conteúdos de qualquer vídeo
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                Cole a transcrição do YouTube para mapear a jornada do vídeo por timestamp,
                identificar ações aplicáveis em aulas e gerar roteiros para Shorts, blog e redes
                sociais.
              </p>
            </div>

            {analysis && (
              <button
                type="button"
                onClick={handleResetWorkspace}
                className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 sm:self-auto"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nova Análise</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[410px_1fr]">
            <aside className="lg:sticky lg:top-24">
              <TranscriptInputPanel
                videoUrlOrTitle={videoUrlOrTitle}
                transcriptText={transcriptText}
                isLoading={isLoading}
                errorMessage={errorMessage}
                onChangeVideoUrlOrTitle={setVideoUrlOrTitle}
                onChangeTranscriptText={setTranscriptText}
                onLoadSample={handleLoadSample}
                onClear={handleClearInput}
                onSubmit={handleSubmit}
              />
            </aside>

            <section id="results-workspace" aria-label="Painel de resultados" className="min-w-0">
              {isLoading ? (
                <ResultsSkeleton />
              ) : !analysis ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8">
                  <div className="max-w-xl">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-600">
                      <Youtube className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-lg font-semibold text-slate-900">
                      Pronto para transformar uma transcrição em insights estruturados
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      Cole a transcrição no painel ao lado ou carregue um dos exemplos para ver o
                      resultado organizado por jornada temporal, checklist condicional e canais de
                      conteúdo.
                    </p>

                    <div className="mt-5 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => handleLoadSample(SAMPLE_TRANSCRIPTS[0])}
                        className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                      >
                        Testar Exemplo Educacional
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadSample(SAMPLE_TRANSCRIPTS[1])}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                      >
                        Testar Exemplo Entretenimento
                      </button>
                    </div>
                  </div>

                  <div className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 sm:grid-cols-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                        <Layers className="h-4 w-4 text-blue-600" aria-hidden="true" />
                        <span>10 Pontos-Chave</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        Linha do tempo exata com 10 marcos objetivos associados aos respectivos
                        timestamps do vídeo.
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                        <ListChecks className="h-4 w-4 text-blue-600" aria-hidden="true" />
                        <span>Action Points Condicionais</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        Checklist executável exibido automaticamente apenas quando o vídeo possui
                        teor educacional ou tutorial.
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                        <Sparkles className="h-4 w-4 text-blue-600" aria-hidden="true" />
                        <span>Conteúdo Derivado</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        Ganchos para Shorts/Reels/TikTok, pautas SEO para blog e formatos para redes
                        sociais prontos para copiar.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-col gap-4 border-b border-slate-200 p-6 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {getCategoryLabelPt(analysis.video_classification.content_category)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">10 pontos-chave</span>
                        <span aria-hidden="true">·</span>
                        {showActionPointsTab ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              Conteúdo instrutivo ({analysis.action_points.length} passos de ação)
                            </span>
                          </span>
                        ) : (
                          <span>Sem guia prático (formato não instrucional)</span>
                        )}
                        {dbStatus?.tableReady && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Salvo no Supabase</span>
                          </>
                        )}
                      </div>

                      <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl [text-wrap:balance]">
                        {activeTitle || analysis.video_classification.detected_topic}
                      </h2>

                      {activeTitle &&
                        activeTitle !== analysis.video_classification.detected_topic && (
                          <p className="text-xs text-slate-500">
                            Tema detectado: {analysis.video_classification.detected_topic}
                          </p>
                        )}
                    </div>

                    <CopyButton
                      text={fullMarkdown}
                      label="Copiar Tudo"
                      copiedLabel="Tudo Copiado"
                      onCopied={notifyCopied}
                    />
                  </div>

                  <div className="border-b border-slate-200 px-6 py-3">
                    <div
                      role="tablist"
                      aria-label="Seções da análise"
                      className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'summary'}
                        onClick={() => setActiveTab('summary')}
                        className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          activeTab === 'summary'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        10 Pontos-Chave
                      </button>

                      {showActionPointsTab && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={activeTab === 'actions'}
                          onClick={() => setActiveTab('actions')}
                          className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            activeTab === 'actions'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Pontos de Ação ({analysis.action_points.length})
                        </button>
                      )}

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'ideas'}
                        onClick={() => setActiveTab('ideas')}
                        className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          activeTab === 'ideas'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Ideias de Conteúdo ({totalDerivedCount})
                      </button>
                    </div>
                  </div>

                  <div className="p-6">
                    <AnimatePresence mode="wait">
                      {activeTab === 'summary' && (
                        <motion.div
                          key="summary"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        >
                          <KeyPointsJourney
                            result={analysis}
                            videoTitle={activeTitle}
                            onCopied={notifyCopied}
                          />
                        </motion.div>
                      )}

                      {activeTab === 'actions' && showActionPointsTab && (
                        <motion.div
                          key="actions"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        >
                          <ActionPointsSection
                            result={analysis}
                            videoTitle={activeTitle}
                            completedSteps={completedSteps}
                            onToggleStep={handleToggleActionStep}
                            onCopied={notifyCopied}
                          />
                        </motion.div>
                      )}

                      {activeTab === 'ideas' && (
                        <motion.div
                          key="ideas"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        >
                          <DerivedContentStudio
                            result={analysis}
                            videoTitle={activeTitle}
                            onCopied={notifyCopied}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </section>
          </div>
        </main>
      )}

      {session && (
        <HistoryDrawer
          isOpen={isHistoryOpen}
          entries={history}
          activeId={activeHistoryId}
          dbStatus={dbStatus}
          isSyncingDb={isSyncingDb}
          onRefreshDb={() => void syncFromSupabase()}
          onCopied={notifyCopied}
          onClose={() => setIsHistoryOpen(false)}
          onSelectEntry={handleSelectHistoryEntry}
          onDeleteEntry={handleDeleteHistoryEntry}
        />
      )}

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.15 }}
            role="status"
            aria-live="polite"
            className="fixed right-6 bottom-6 z-50 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
