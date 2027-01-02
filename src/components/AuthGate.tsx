import { CheckCircle2, Eye, EyeOff, Layers, ListChecks, Loader2, Lock, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { AuthSessionPayload } from '../types/analysis.ts';

interface AuthGateProps {
  onAuthenticated: (session: AuthSessionPayload) => void;
  sessionNotice?: string | null;
}

type AuthMode = 'login' | 'signup';

export function AuthGate({ onAuthenticated, sessionNotice }: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage('Informe seu e-mail para continuar.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/signup';
      const payload =
        mode === 'login'
          ? { email: normalizedEmail, password }
          : { email: normalizedEmail, password, fullName: fullName.trim() || undefined };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setErrorMessage(data?.error || 'Não foi possível concluir a autenticação.');
        return;
      }

      if (data?.requiresEmailConfirmation) {
        setInfoMessage(
          data.message ||
            'Conta criada! Confirme seu e-mail pelo link enviado antes de entrar.',
        );
        setMode('login');
        setPassword('');
        return;
      }

      if (data?.accessToken && data?.user) {
        onAuthenticated({
          user: data.user,
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          expiresAt: data.expiresAt,
        });
        return;
      }

      setErrorMessage('Resposta de autenticação incompleta. Tente novamente.');
    } catch {
      setErrorMessage('Erro de conexão com o servidor de autenticação. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1.1fr_430px] lg:gap-14">
        <div id="como-funciona" className="space-y-8 pt-2">
          <div>
            <p className="text-xs font-semibold text-blue-700">
              Acesso autenticado via Supabase
            </p>
            <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Transforme transcrições do YouTube em 10 pontos-chave e ideias de conteúdo
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              Entre na sua conta para gerar resumos cronológicos com timestamps, checklists
              educacionais automáticos e roteiros derivados salvos no seu histórico pessoal.
            </p>
          </div>

          <div id="recursos" className="divide-y divide-slate-200 border-t border-slate-200">
            <div className="flex items-start gap-3.5 py-4">
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Jornada em 10 Pontos-Chave
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Mapeamento cronológico direto ao ponto com timestamps destacados em formato
                  tabular.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-4">
              <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Pontos de Ação Condicionais
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Detecta aulas e tutoriais para montar um checklist prático vinculado ao seu perfil
                  no Supabase.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-4">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Ideias para Shorts, Blog e Redes Sociais
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Ganchos com faixa de corte, estruturas SEO H2/H3 e pautas prontas para copiar em
                  um clique.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-4">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Geração protegida por conta
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Todas as solicitações de análise por IA são validadas no servidor e liberadas somente
                  para sessões autenticadas.
                </p>
              </div>
            </div>
          </div>
        </div>

        <section
          id="acesso-conta"
          aria-labelledby="auth-card-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 id="auth-card-heading" className="text-lg font-bold tracking-tight text-slate-900">
              {mode === 'login' ? 'Entrar na sua conta' : 'Criar nova conta'}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {mode === 'login'
              ? 'Use seu e-mail e senha cadastrados no Supabase para liberar o gerador.'
              : 'Crie seu acesso gratuito para analisar transcrições e salvar seu histórico.'}
          </p>

          <div
            role="tablist"
            aria-label="Modo de autenticação"
            className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`cursor-pointer rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`cursor-pointer rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Criar Conta
            </button>
          </div>

          {sessionNotice && !errorMessage && !infoMessage && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800"
            >
              {sessionNotice}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{infoMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700">
                  Nome (opcional)
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700">
                E-mail
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                Senha
              </label>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{mode === 'login' ? 'Entrando...' : 'Criando conta...'}</span>
                </>
              ) : (
                <span>{mode === 'login' ? 'Entrar na Conta' : 'Criar Conta'}</span>
              )}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
