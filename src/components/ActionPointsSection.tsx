import { CheckSquare, Clock, Square } from 'lucide-react';
import { useMemo } from 'react';
import type { VideoAnalysisResult } from '../types/analysis.ts';
import { formatActionPointsMarkdown } from '../utils/formatters.ts';
import { CopyButton } from './CopyButton.tsx';

interface ActionPointsSectionProps {
  result: VideoAnalysisResult;
  videoTitle?: string;
  completedSteps: number[];
  onToggleStep: (step: number) => void;
  onCopied: (label: string) => void;
}

export function ActionPointsSection({
  result,
  videoTitle,
  completedSteps,
  onToggleStep,
  onCopied,
}: ActionPointsSectionProps) {
  const markdownActions = useMemo(
    () => formatActionPointsMarkdown(result, videoTitle),
    [result, videoTitle],
  );

  if (
    !result.video_classification.is_educational_or_informational ||
    result.action_points.length === 0
  ) {
    return null;
  }

  const completedCount = completedSteps.length;
  const totalCount = result.action_points.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Pontos de Ação Educacionais
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Passos práticos detectados automaticamente ·{' '}
            <span className="font-mono tabular-nums text-slate-700">
              {completedCount} de {totalCount} concluídos
            </span>
          </p>
        </div>

        <CopyButton
          text={markdownActions}
          label="Copiar Pontos de Ação"
          onCopied={onCopied}
        />
      </div>

      <ul className="divide-y divide-slate-200/80 border-t border-slate-200">
        {result.action_points.map((item) => {
          const isDone = completedSteps.includes(item.step);
          return (
            <li key={item.step} className="py-4 transition-colors hover:bg-slate-50/70 sm:px-2">
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  onClick={() => onToggleStep(item.step)}
                  className="mt-0.5 cursor-pointer rounded text-slate-500 transition-colors hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  aria-label={`Marcar passo ${item.step}: ${item.action_title}`}
                >
                  {isDone ? (
                    <CheckSquare className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Square className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4
                      className={`text-sm font-semibold transition-colors ${
                        isDone ? 'text-slate-400 line-through' : 'text-slate-900'
                      }`}
                    >
                      Passo {item.step}. {item.action_title}
                    </h4>

                    <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 tabular-nums">
                      <Clock className="h-3 w-3 text-blue-600" aria-hidden="true" />
                      <span>{item.related_timestamp}</span>
                    </span>
                  </div>

                  <p
                    className={`mt-1 text-sm leading-relaxed ${
                      isDone ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {item.action_description}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
