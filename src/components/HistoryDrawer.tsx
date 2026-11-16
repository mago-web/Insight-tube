import { Trash2, X } from 'lucide-react';
import type { SavedAnalysisEntry } from '../types/analysis.ts';
import { getCategoryLabelPt } from '../utils/formatters.ts';

interface HistoryDrawerProps {
  isOpen: boolean;
  entries: SavedAnalysisEntry[];
  activeId: string | null;
  onClose: () => void;
  onSelectEntry: (entry: SavedAnalysisEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export function HistoryDrawer({
  isOpen,
  entries,
  activeId,
  onClose,
  onSelectEntry,
  onDeleteEntry,
}: HistoryDrawerProps) {
  if (!isOpen) return null;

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
              Histórico de Análises
            </h2>
            <p className="text-xs text-slate-500">
              Salvo localmente no seu navegador ({entries.length})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar histórico"
            className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {entries.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700">Nenhuma análise salva ainda</p>
              <p className="mt-1 text-xs text-slate-500">
                As transcrições analisadas aparecem aqui para consulta rápida.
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
