import { Database, RefreshCw, Trash2, X } from 'lucide-react';
import type { SavedAnalysisEntry } from '../types/analysis.ts';
import { getCategoryLabelPt } from '../utils/formatters.ts';
import { CopyButton } from './CopyButton.tsx';

export interface DbConnectionInfo {
  configured: boolean;
  connected: boolean;
  tableReady: boolean;
  schemaMigrationNeeded?: boolean;
  errorCode?: string;
  message?: string;
}

const SUPABASE_SCHEMA_SQL = `create table if not exists public.video_analyses (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  video_url_or_title text not null default '',
  transcript_excerpt text not null default '',
  transcript_length integer not null default 0,
  result jsonb not null,
  completed_steps integer[] not null default '{}'
);

alter table public.video_analyses
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists idx_video_analyses_user_created_at
  on public.video_analyses (user_id, created_at desc);

alter table public.video_analyses enable row level security;

drop policy if exists "Allow public read video_analyses" on public.video_analyses;
drop policy if exists "Allow public insert video_analyses" on public.video_analyses;
drop policy if exists "Allow public update video_analyses" on public.video_analyses;
drop policy if exists "Allow public delete video_analyses" on public.video_analyses;

drop policy if exists "Users read own video_analyses" on public.video_analyses;
create policy "Users read own video_analyses"
  on public.video_analyses for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users insert own video_analyses" on public.video_analyses;
create policy "Users insert own video_analyses"
  on public.video_analyses for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users update own video_analyses" on public.video_analyses;
create policy "Users update own video_analyses"
  on public.video_analyses for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users delete own video_analyses" on public.video_analyses;
create policy "Users delete own video_analyses"
  on public.video_analyses for delete to authenticated
  using (auth.uid() = user_id);`;

interface HistoryDrawerProps {
  isOpen: boolean;
  entries: SavedAnalysisEntry[];
  activeId: string | null;
  dbStatus: DbConnectionInfo | null;
  isSyncingDb: boolean;
  onRefreshDb: () => void;
  onCopied: (label: string) => void;
  onClose: () => void;
  onSelectEntry: (entry: SavedAnalysisEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export function HistoryDrawer({
  isOpen,
  entries,
  activeId,
  dbStatus,
  isSyncingDb,
  onRefreshDb,
  onCopied,
  onClose,
  onSelectEntry,
  onDeleteEntry,
}: HistoryDrawerProps) {
  if (!isOpen) return null;

  const needsSqlSetup =
    dbStatus?.configured &&
    (dbStatus?.errorCode === 'PGRST205' ||
      dbStatus?.errorCode === 'MISSING_USER_ID_COLUMN' ||
      dbStatus?.schemaMigrationNeeded);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-drawer-title"
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="history-drawer-title" className="text-base font-semibold text-slate-900">
              Seu Histórico
            </h2>
            <p className="text-xs text-slate-500">
              {dbStatus?.tableReady
                ? `Sincronizado com Supabase · ${entries.length} registros`
                : `Sessão atual (${entries.length})`}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefreshDb}
              disabled={isSyncingDb}
              aria-label="Sincronizar histórico com o banco"
              className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${isSyncingDb ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar histórico"
              className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {needsSqlSetup && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-start gap-2.5">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs font-semibold text-amber-900">
                    {dbStatus?.schemaMigrationNeeded
                      ? 'Atualize o schema no Supabase para histórico por usuário'
                      : 'Crie a tabela no Supabase para persistir na nuvem'}
                  </p>
                  <p className="text-xs leading-relaxed text-amber-800">
                    Copie o SQL abaixo, execute no SQL Editor do Supabase para habilitar a coluna{' '}
                    <code className="font-mono">user_id</code> e políticas RLS por conta, depois
                    clique em Verificar.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <CopyButton
                      text={SUPABASE_SCHEMA_SQL}
                      label="Copiar SQL"
                      copiedLabel="SQL Copiado"
                      onCopied={onCopied}
                    />
                    <button
                      type="button"
                      onClick={onRefreshDb}
                      disabled={isSyncingDb}
                      className="cursor-pointer rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {isSyncingDb ? 'Verificando...' : 'Verificar Tabela'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {entries.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700">Nenhuma análise salva ainda</p>
              <p className="mt-1 text-xs text-slate-500">
                As transcrições analisadas na sua conta aparecem aqui para consulta rápida.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {entries.map((entry) => {
                const isSelected = entry.id === activeId;
                const dateLabel = new Date(entry.createdAt).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const catLabel = getCategoryLabelPt(
                  entry.result.video_classification.content_category,
                );

                return (
                  <li key={entry.id} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectEntry(entry);
                          onClose();
                        }}
                        className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                      >
                        <div className="text-xs text-slate-500">
                          {catLabel} · {dateLabel}
                        </div>
                        <div
                          className={`mt-1 truncate text-sm font-semibold ${
                            isSelected ? 'text-blue-700' : 'text-slate-900 hover:text-blue-600'
                          }`}
                        >
                          {entry.videoUrlOrTitle || entry.result.video_classification.detected_topic}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {entry.transcriptExcerpt}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        aria-label="Excluir análise do histórico"
                        className="cursor-pointer rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
