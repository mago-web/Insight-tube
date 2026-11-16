import { History, Plus } from 'lucide-react';

interface TopBarProps {
  hasResult: boolean;
  historyCount: number;
  onNavigateSection: (section: 'summary' | 'ideas' | 'samples') => void;
  onOpenHistory: () => void;
  onResetWorkspace: () => void;
}

export function TopBar({
  hasResult,
  historyCount,
  onNavigateSection,
  onOpenHistory,
  onResetWorkspace,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onResetWorkspace}
          className="cursor-pointer whitespace-nowrap shrink-0 text-left text-lg font-bold tracking-tight text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded"
        >
          InsightTube
        </button>

        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigateSection('summary')}
            className={`cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
              hasResult ? 'text-slate-700' : 'text-slate-500'
            }`}
          >
            Pontos-Chave
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('ideas')}
            className="cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            Ideias Derivadas
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('samples')}
            className="cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            Exemplos
          </button>
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            <History className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Histórico ({historyCount})</span>
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label="Abrir histórico"
            className="inline-flex md:hidden cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{historyCount}</span>
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nova Análise</span>
          </button>
        </div>
      </div>
    </header>
  );
}
