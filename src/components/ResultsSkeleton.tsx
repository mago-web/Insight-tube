export function ResultsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Analisando transcrição do vídeo"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-3.5 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-6 w-80 max-w-full animate-pulse rounded bg-slate-200" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-200" />
      </div>

      <div className="mt-5 flex gap-2 border-b border-slate-200 pb-4">
        <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100" />
        <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100" />
      </div>

      <div className="mt-6 space-y-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="flex items-start gap-4">
            <div className="h-7 w-16 shrink-0 animate-pulse rounded-md bg-blue-100" />
            <div className="flex-1 space-y-2 pt-0.5">
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="h-3.5 w-full animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
