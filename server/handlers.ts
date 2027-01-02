import type { AuthUser, SavedAnalysisEntry } from '../src/types/analysis.ts';
import { AiWebhookError, analyzeYoutubeTranscript, isTimeoutOrAbortError } from './aiWebhook.ts';
import {
  checkSupabaseStatus,
  deleteAnalysisFromSupabase,
  listAnalysesFromSupabase,
  saveAnalysisToSupabase,
  updateCompletedStepsInSupabase,
} from './supabase.ts';
import {
  extractBearerToken,
  refreshSupabaseSession,
  signInWithSupabase,
  signOutFromSupabase,
  signUpWithSupabase,
  verifySupabaseAccessToken,
} from './supabaseAuth.ts';

export interface HandlerResponse {
  status: number;
  body: unknown;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function requireAuthenticatedUser(
  authHeader: string | undefined,
): Promise<{ ok: true; user: AuthUser; accessToken: string } | { ok: false; response: HandlerResponse }> {
  const accessToken = extractBearerToken(authHeader);
  if (!accessToken) {
    return {
      ok: false,
      response: {
        status: 401,
        body: {
          error: 'Autenticação obrigatória. Faça login na sua conta para continuar.',
          code: 'UNAUTHORIZED',
        },
      },
    };
  }

  const user = await verifySupabaseAccessToken(accessToken);
  if (!user) {
    return {
      ok: false,
      response: {
        status: 401,
        body: {
          error: 'Sessão inválida ou expirada. Faça login novamente para gerar insights.',
          code: 'INVALID_SESSION',
        },
      },
    };
  }

  return { ok: true, user, accessToken };
}

export async function handleSignUp(payload: unknown): Promise<HandlerResponse> {
  const body = (payload && typeof payload === 'object' ? payload : {}) as {
    email?: unknown;
    password?: unknown;
    fullName?: unknown;
  };

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : undefined;

  if (!email || !EMAIL_REGEX.test(email)) {
    return { status: 400, body: { error: 'Informe um endereço de e-mail válido.' } };
  }

  if (password.length < 6 || password.length > 128) {
    return { status: 400, body: { error: 'A senha deve ter entre 6 e 128 caracteres.' } };
  }

  const result = await signUpWithSupabase(email, password, fullName);
  if (!result.ok) {
    return { status: result.status, body: { error: result.error } };
  }

  if (result.requiresEmailConfirmation) {
    return {
      status: 200,
      body: {
        requiresEmailConfirmation: true,
        user: result.user,
        message: result.message,
      },
    };
  }

  return {
    status: 201,
    body: {
      requiresEmailConfirmation: false,
      ...result.session,
    },
  };
}

export async function handleSignIn(payload: unknown): Promise<HandlerResponse> {
  const body = (payload && typeof payload === 'object' ? payload : {}) as {
    email?: unknown;
    password?: unknown;
  };

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !EMAIL_REGEX.test(email)) {
    return { status: 400, body: { error: 'Informe um endereço de e-mail válido.' } };
  }

  if (!password || password.length > 128) {
    return { status: 400, body: { error: 'Informe sua senha.' } };
  }

  const result = await signInWithSupabase(email, password);
  if (!result.ok) {
    return { status: result.status, body: { error: result.error } };
  }

  return { status: 200, body: result.session };
}

export async function handleGetCurrentUser(authHeader: string | undefined): Promise<HandlerResponse> {
  const auth = await requireAuthenticatedUser(authHeader);
  if (!auth.ok) return auth.response;
  return { status: 200, body: { user: auth.user } };
}

export async function handleRefreshSession(payload: unknown): Promise<HandlerResponse> {
  const body = (payload && typeof payload === 'object' ? payload : {}) as {
    refreshToken?: unknown;
  };

  const refreshToken = typeof body.refreshToken === 'string' ? body.refreshToken.trim() : '';
  if (!refreshToken) {
    return { status: 400, body: { error: 'Token de atualização ausente.' } };
  }

  const result = await refreshSupabaseSession(refreshToken);
  if (!result.ok) {
    return { status: result.status, body: { error: result.error } };
  }

  return { status: 200, body: result.session };
}

export async function handleSignOut(authHeader: string | undefined): Promise<HandlerResponse> {
  const token = extractBearerToken(authHeader);
  if (token) {
    await signOutFromSupabase(token);
  }
  return { status: 200, body: { ok: true } };
}

export async function handleDbStatus(authHeader?: string): Promise<HandlerResponse> {
  const token = extractBearerToken(authHeader) ?? undefined;
  const status = await checkSupabaseStatus(token);
  return { status: 200, body: status };
}

export async function handleListAnalyses(authHeader: string | undefined): Promise<HandlerResponse> {
  const auth = await requireAuthenticatedUser(authHeader);
  if (!auth.ok) return auth.response;

  const data = await listAnalysesFromSupabase(auth.user.id, auth.accessToken, 30);
  return { status: 200, body: data };
}

export async function handleUpdateAnalysisSteps(
  id: string | undefined,
  payload: unknown,
  authHeader: string | undefined,
): Promise<HandlerResponse> {
  const auth = await requireAuthenticatedUser(authHeader);
  if (!auth.ok) return auth.response;

  const body = (payload && typeof payload === 'object' ? payload : {}) as {
    completedSteps?: unknown;
  };

  if (!id || !Array.isArray(body.completedSteps)) {
    return {
      status: 400,
      body: { error: 'Payload inválido para atualização de passos.' },
    };
  }

  const sanitizedSteps = body.completedSteps.filter((step): step is number =>
    Number.isInteger(step),
  );
  const ok = await updateCompletedStepsInSupabase(
    id,
    sanitizedSteps,
    auth.user.id,
    auth.accessToken,
  );
  return { status: 200, body: { ok } };
}

export async function handleDeleteAnalysis(
  id: string | undefined,
  authHeader: string | undefined,
): Promise<HandlerResponse> {
  const auth = await requireAuthenticatedUser(authHeader);
  if (!auth.ok) return auth.response;

  if (!id) {
    return { status: 400, body: { error: 'ID inválido.' } };
  }
  const ok = await deleteAnalysisFromSupabase(id, auth.user.id, auth.accessToken);
  return { status: 200, body: { ok } };
}

export async function handleAnalyzeTranscript(
  payload: unknown,
  authHeader: string | undefined,
): Promise<HandlerResponse> {
  // Enforce Supabase authentication strictly BEFORE any AI webhook call
  const auth = await requireAuthenticatedUser(authHeader);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const body = (payload && typeof payload === 'object' ? payload : {}) as {
      transcript_text?: unknown;
      video_url_or_title?: unknown;
    };

    const { transcript_text, video_url_or_title } = body;

    if (typeof transcript_text !== 'string' || transcript_text.trim().length < 80) {
      return {
        status: 400,
        body: {
          error:
            'Cole uma transcrição com pelo menos 80 caracteres para gerar os 10 pontos-chave e ideias de conteúdo.',
        },
      };
    }

    if (transcript_text.length > 180000) {
      return {
        status: 400,
        body: {
          error: 'A transcrição excede o limite de 180.000 caracteres por análise.',
        },
      };
    }

    const titleContext =
      typeof video_url_or_title === 'string' ? video_url_or_title.trim() : '';

    const result = await analyzeYoutubeTranscript(transcript_text, titleContext);

    const entry: SavedAnalysisEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: auth.user.id,
      createdAt: new Date().toISOString(),
      videoUrlOrTitle: titleContext || result.video_classification.detected_topic,
      transcriptExcerpt: transcript_text.trim().slice(0, 140),
      transcriptLength: transcript_text.trim().length,
      result,
      completedSteps: [],
    };

    const persistence = await saveAnalysisToSupabase(entry, auth.user.id, auth.accessToken);

    return {
      status: 200,
      body: {
        ...result,
        savedEntry: entry,
        persistence,
      },
    };
  } catch (error) {
    console.error('Erro ao analisar transcrição:', error);
    const errorName = error instanceof Error ? error.name : '';
    const message = error instanceof Error ? error.message : String(error);

    if (errorName === 'TimeoutError' || errorName === 'AbortError' || isTimeoutOrAbortError(error)) {
      return {
        status: 504,
        body: {
          error: 'A análise demorou mais do que o esperado. Tente novamente.',
        },
      };
    }

    if (error instanceof AiWebhookError) {
      switch (error.code) {
        case 'AI_WEBHOOK_URL_MISSING':
          return {
            status: 500,
            body: {
              error:
                'A variável de ambiente AI_WEBHOOK_URL não está configurada no servidor. Configure-a no .env (local) ou nas variáveis de ambiente da Vercel e reinicie/faça um novo deploy.',
            },
          };
        case 'AI_WEBHOOK_NO_RESPONSE_MODULE':
          return {
            status: 502,
            body: {
              error:
                'O webhook de IA recebeu a solicitação, mas não devolveu o resultado. Verifique se o cenário possui um módulo "Webhook response" retornando o JSON da análise.',
            },
          };
        case 'AI_WEBHOOK_INVALID_JSON':
        case 'AI_WEBHOOK_INVALID_SHAPE':
          return {
            status: 502,
            body: {
              error:
                'O webhook de IA retornou uma resposta em formato inesperado. Verifique se ele devolve o JSON da análise no formato esperado.',
            },
          };
        case 'AI_WEBHOOK_HTTP_ERROR': {
          const status = error.httpStatus;
          if (status === 429) {
            return {
              status: 429,
              body: {
                error:
                  'Limite de requisições do webhook de IA atingido no momento. Aguarde alguns segundos e tente novamente.',
              },
            };
          }
          if (status === 410 || status === 404) {
            return {
              status: 502,
              body: {
                error:
                  'O webhook de IA não está ativo. Verifique se o cenário está ligado e se a URL em AI_WEBHOOK_URL está correta.',
              },
            };
          }
          return {
            status: 502,
            body: {
              error: `O webhook de IA retornou um erro (status ${status ?? 'desconhecido'}). Tente novamente em instantes.`,
            },
          };
        }
      }
    }

    return {
      status: 500,
      body: {
        error:
          'Não foi possível processar a transcrição agora. Verifique o texto enviado e tente novamente.',
      },
    };
  }
}
