import { ArrowRight, Eraser, Loader2, PlayCircle } from 'lucide-react';
import { useMemo } from 'react';
import { SAMPLE_TRANSCRIPTS, type SampleTranscript } from '../data/sampleTranscripts.ts';

interface TranscriptInputPanelProps {
  videoUrlOrTitle: string;
  transcriptText: string;
  isLoading: boolean;
  errorMessage: string | null;
  onChangeVideoUrlOrTitle: (value: string) => void;
  onChangeTranscriptText: (value: string) => void;
  onLoadSample: (sample: SampleTranscript) => void;
  onClear: () => void;
  onSubmit: () => void;
}

export function TranscriptInputPanel({
  videoUrlOrTitle,
  transcriptText,
  isLoading,
  errorMessage,
  onChangeVideoUrlOrTitle,
  onChangeTranscriptText,
  onLoadSample,
  onClear,
  onSubmit,
}: TranscriptInputPanelProps) {
  const stats = useMemo(() => {
    const trimmed = transcriptText.trim();
    const charCount = trimmed.length;
    const timestampMatches = trimmed.match(/\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/g);
    return {
      charCount,
      timestampCount: timestampMatches ? timestampMatches.length : 0,
    };
  }, [transcriptText]);

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <section
      aria-labelledby="input-panel-heading"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="input-panel-heading" className="text-base font-semibold text-slate-900">
            Transcrição do Vídeo
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Cole a transcrição completa com ou sem timestamps para gerar a jornada em 10 pontos.
          </p>
        </div>

        {(transcriptText.length > 0 || videoUrlOrTitle.length > 0) && (
          <button
            type="button"
            onClick={onClear}
            disabled={isLoading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Limpar</span>
          </button>
        )}
      </div>

      <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="video-context-input" className="block text-xs font-medium text-slate-700">
            Título ou link do vídeo (opcional)
          </label>
          <input
            id="video-context-input"
            type="text"
            value={videoUrlOrTitle}
            onChange={(e) => onChangeVideoUrlOrTitle(e.target.value)}
            placeholder="Ex.: https://youtube.com/watch?v=... ou título da aula"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="transcript-textarea" className="block text-xs font-medium text-slate-700">
              Texto da transcrição
            </label>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {stats.charCount.toLocaleString('pt-BR')} caracteres · {stats.timestampCount} timestamps
            </span>
          </div>
          <textarea
            id="transcript-textarea"
            rows={12}
            value={transcriptText}
            onChange={(e) => onChangeTranscriptText(e.target.value)}
            placeholder="00:00 Cole aqui a transcrição extraída do YouTube..."
            required
            className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-3 font-sans text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || transcriptText.trim().length < 20}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Analisando transcrição...</span>
            </>
          ) : (
            <>
              <span>Analisar Transcrição</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div id="samples-anchor" className="mt-6 border-t border-slate-200 pt-5">
        <p className="text-xs font-semibold text-slate-700">Testar com transcrições de exemplo</p>
        <p className="mt-0.5 text-xs text-slate-500">
          Compare a detecção automática de conteúdo educacional vs. entretenimento.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2.5">
          {SAMPLE_TRANSCRIPTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isLoading}
              onClick={() => onLoadSample(sample)}
              className="group flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
            >
              <PlayCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-blue-600"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">{sample.label}</div>
                <div className="mt-0.5 text-xs text-slate-500">{sample.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
