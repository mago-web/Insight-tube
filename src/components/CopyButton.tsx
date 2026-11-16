import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { copyTextToClipboard } from '../utils/formatters.ts';

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  onCopied?: (label: string) => void;
  variant?: 'default' | 'subtle';
}

export function CopyButton({
  text,
  label = 'Copiar',
  copiedLabel = 'Copiado',
  onCopied,
  variant = 'default',
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const success = await copyTextToClipboard(text);
    if (success) {
      setCopied(true);
      onCopied?.(label);
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  const baseClass =
    variant === 'default'
      ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 px-3 py-1.5 text-xs font-medium rounded-lg'
      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-medium rounded-md';

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex cursor-pointer items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0 ${baseClass}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
