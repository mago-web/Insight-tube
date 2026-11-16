import { Clock, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { KeyPointItem, VideoAnalysisResult } from '../types/analysis.ts';
import { formatKeyPointsMarkdown } from '../utils/formatters.ts';
import { CopyButton } from './CopyButton.tsx';

interface KeyPointsJourneyProps {
  result: VideoAnalysisResult;
  videoTitle?: string;
  onCopied: (label: string) => void;
}

export function KeyPointsJourney({ result, videoTitle, onCopied }: KeyPointsJourneyProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPoints = useMemo<KeyPointItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return result.summary_10_key_points;
    return result.summary_10_key_points.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.timestamp.toLowerCase().includes(q),
    );
  }, [result.summary_10_key_points, searchQuery]);

  const markdownSummary = useMemo(
    () => formatKeyPointsMarkdown(result, videoTitle),
    [result, videoTitle],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Jornada em 10 Pontos-Chave
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Ordem cronológica com marcações de tempo extraídas para consulta rápida.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar pontos..."
              aria-label="Filtrar pontos-chave"
              className="w-44 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:w-52"
            />
          </div>

          <CopyButton
            text={markdownSummary}
            label="Copiar Resumo"
            onCopied={onCopied}
          />
        </div>
      </div>

      {filteredPoints.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
          Nenhum ponto-chave corresponde ao filtro &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <ol className="relative divide-y divide-slate-200/80 border-t border-slate-200">
          {filteredPoints.map((point) => (
            <li
              key={point.index}
              className="group flex flex-col gap-3 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-start sm:gap-5 sm:px-2"
            >
              <div className="flex items-center gap-3 sm:w-36 sm:shrink-0 sm:pt-0.5">
                <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                  {String(point.index).padStart(2, '0')}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700 tabular-nums">
                  <Clock className="h-3 w-3 text-blue-600" aria-hidden="true" />
                  <span>{point.timestamp}</span>
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-semibold text-slate-900">{point.title}</h4>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{point.description}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
