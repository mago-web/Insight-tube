import type { SavedAnalysisEntry } from '../src/types/analysis.ts';
import { analyzeYoutubeTranscript, getGeminiErrorStatus } from './gemini.ts';
import {
  checkSupabaseStatus,
  deleteAnalysisFromSupabase,
  listAnalysesFromSupabase,
  saveAnalysisToSupabase,
  updateCompletedStepsInSupabase,
} from './supabase.ts';

export interface HandlerResponse {
  status: number;
  body: unknown;
}

export async function handleDbStatus(): Promise<HandlerResponse> {
  const status = await checkSupabaseStatus();
  return { status: 200, body: status };
}

export async function handleListAnalyses(): Promise<HandlerResponse> {
  const data = await listAnalysesFromSupabase(30);
  return { status: 200, body: data };
}

export async function handleUpdateAnalysisSteps(
  id: string | undefined,
  payload: unknown,
): Promise<HandlerResponse> {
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
  const ok = await updateCompletedStepsInSupabase(id, sanitizedSteps);
  return { status: 200, body: { ok } };
}

export async function handleDeleteAnalysis(id: string | undefined): Promise<HandlerResponse> {
  if (!id) {
    return { status: 400, body: { error: 'ID inválido.' } };
  }
  const ok = await deleteAnalysisFromSupabase(id);
  return { status: 200, body: { ok } };
}

export async function handleAnalyzeTranscript(payload: unknown): Promise<HandlerResponse> {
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
      createdAt: new Date().toISOString(),
      videoUrlOrTitle: titleContext || result.video_classification.detected_topic,
      transcriptExcerpt: transcript_text.trim().slice(0, 140),
      transcriptLength: transcript_text.trim().length,
      result,
      completedSteps: [],
    };

    const persistence = await saveAnalysisToSupabase(entry);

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
    const message = error instanceof Error ? error.message : String(error);
    const status = getGeminiErrorStatus(error);

    if (status === 504 || (error instanceof Error && error.name === 'TimeoutError')) {
      return {
        status: 504,
        body: { error: 'A análise demorou mais do que o esperado. Tente novamente.' },
      };
    }

    if (status === 502 || status === 503) {
      return {
        status: 503,
        body: { error: 'O Gemini está temporariamente indisponível. Aguarde um pouco e tente novamente.' },
      };
    }

    if (message.includes('GEMINI_API_KEY_MISSING')) {
      return {
        status: 500,
        body: {
          error:
            'A variável de ambiente GEMINI_API_KEY não está configurada no servidor. Configure-a nas variáveis de ambiente da Vercel (Settings > Environment Variables) e faça um novo deploy.',
        },
      };
    }

    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      return {
        status: 403,
        body: {
          error:
            'Chave da API Gemini inválida ou sem permissão. Verifique o valor da variável GEMINI_API_KEY nas variáveis de ambiente do servidor.',
        },
      };
    }

    if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
      return {
        status: 429,
        body: {
          error:
            'Limite de requisições da API Gemini atingido no momento. Aguarde alguns segundos e tente novamente.',
        },
      };
    }

    if (status === 404 || message.includes('NOT_FOUND')) {
      return {
        status: 502,
        body: {
          error:
            'Modelo Gemini indisponível para esta chave de API. Você pode definir um modelo compatível na variável de ambiente GEMINI_MODEL na Vercel.',
        },
      };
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
