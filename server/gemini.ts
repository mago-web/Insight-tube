import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { setTimeout as delay } from 'node:timers/promises';
import type { VideoAnalysisResult } from '../src/types/analysis.ts';

const DEFAULT_PRIMARY_MODEL = 'gemini-4-hydrogen';
const FAST_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

// On Vercel (60s maxDuration), reserve ~10s for auth, Supabase save, and response overhead.
const TOTAL_TIMEOUT_MS = process.env.VERCEL ? 50_000 : 90_000;
const PRIMARY_ATTEMPT_TIMEOUT_MS = process.env.VERCEL ? 24_000 : 30_000;
const RETRY_DELAY_MS = 600;
const MIN_FALLBACK_TIME_MS = 10_000;

export function getGeminiErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) return;
  return typeof error.status === 'number' ? error.status : undefined;
}

export function isTimeoutOrAbortError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const name = 'name' in error && typeof error.name === 'string' ? error.name : '';
  const message = 'message' in error && typeof error.message === 'string' ? error.message.toLowerCase() : '';
  return (
    name === 'TimeoutError' ||
    name === 'AbortError' ||
    message.includes('aborted due to timeout') ||
    message.includes('operation was aborted')
  );
}

function getGeminiApiKey(): string | undefined {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.API_KEY,
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
    if (cleaned && cleaned !== 'MY_GEMINI_API_KEY' && cleaned !== 'SUA_CHAVE_GEMINI_AQUI') {
      return cleaned;
    }
  }

  return undefined;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY_MISSING: Variável de ambiente GEMINI_API_KEY não configurada no servidor.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      retryOptions: { attempts: 1 },
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGeminiModel(): string {
  const raw = process.env.GEMINI_MODEL?.trim().replace(/^["']|["']$/g, '').trim();
  return raw || DEFAULT_PRIMARY_MODEL;
}

function getThinkingConfig(
  model: string,
  preferMinimal = false,
): { thinkingLevel: ThinkingLevel } | undefined {
  if (/^gemini-3\.1-flash-lite/i.test(model)) {
    return { thinkingLevel: preferMinimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW };
  }
  if (/^gemini-[34]/i.test(model)) {
    return { thinkingLevel: ThinkingLevel.LOW };
  }
  return undefined;
}

const ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'video_classification',
    'summary_10_key_points',
    'action_points',
    'derived_content_ideas',
  ],
  properties: {
    video_classification: {
      type: Type.OBJECT,
      required: ['is_educational_or_informational', 'content_category', 'detected_topic'],
      properties: {
        is_educational_or_informational: {
          type: Type.BOOLEAN,
          description:
            'Verdadeiro somente quando o vídeo tem caráter educativo, tutorial, informativo, explicativo ou how-to. Falso se for estritamente entretenimento, humor, vlog casual ou conversa sem ensinamentos aplicáveis.',
        },
        content_category: {
          type: Type.STRING,
          description:
            'Uma das categorias: educational, informational, tutorial, how-to, entertainment, vlog, other.',
        },
        detected_topic: {
          type: Type.STRING,
          description: 'Tema central detectado no vídeo em português claro e conciso.',
        },
      },
    },
    summary_10_key_points: {
      type: Type.ARRAY,
      description: 'Lista com exatamente 10 pontos-chave do vídeo em ordem cronológica.',
      items: {
        type: Type.OBJECT,
        required: ['index', 'timestamp', 'title', 'description'],
        properties: {
          index: {
            type: Type.INTEGER,
            description: 'Número sequencial de 1 a 10.',
          },
          timestamp: {
            type: Type.STRING,
            description: 'Timestamp exato ou estimado da transcrição no formato MM:SS ou HH:MM:SS.',
          },
          title: {
            type: Type.STRING,
            description: 'Título curto, claro e direto do marco do vídeo.',
          },
          description: {
            type: Type.STRING,
            description: 'Síntese objetiva e acionável do que é abordado nesse trecho.',
          },
        },
      },
    },
    action_points: {
      type: Type.ARRAY,
      description:
        'Passos práticos e executáveis apenas se is_educational_or_informational for true. Retorne array vazio [] quando o vídeo for apenas entretenimento/vlog sem caráter instrutivo.',
      items: {
        type: Type.OBJECT,
        required: ['step', 'action_title', 'action_description', 'related_timestamp'],
        properties: {
          step: {
            type: Type.INTEGER,
            description: 'Número do passo prático (1, 2, 3...).',
          },
          action_title: {
            type: Type.STRING,
            description: 'Ação clara iniciada por verbo no imperativo ou infinitivo.',
          },
          action_description: {
            type: Type.STRING,
            description: 'Como executar a ação na prática com base nos ensinamentos do vídeo.',
          },
          related_timestamp: {
            type: Type.STRING,
            description: 'Timestamp relacionado no formato MM:SS ou HH:MM:SS.',
          },
        },
      },
    },
    derived_content_ideas: {
      type: Type.OBJECT,
      required: ['short_videos', 'blog_posts', 'social_media_posts'],
      properties: {
        short_videos: {
          type: Type.ARRAY,
          description: '3 a 4 ideias de cortes e vídeos curtos para YouTube Shorts, Reels e TikTok.',
          items: {
            type: Type.OBJECT,
            required: ['title_hook', 'concept', 'suggested_timestamp_range'],
            properties: {
              title_hook: {
                type: Type.STRING,
                description: 'Gancho inicial forte (primeiros 3 segundos) para prender atenção.',
              },
              concept: {
                type: Type.STRING,
                description: 'Roteiro resumido de até 60 segundos explicando o corte e o desfecho.',
              },
              suggested_timestamp_range: {
                type: Type.STRING,
                description: 'Faixa de tempo sugerida do vídeo original, ex.: 02:15 - 03:10.',
              },
            },
          },
        },
        blog_posts: {
          type: Type.ARRAY,
          description: '2 a 3 ideias de artigos para Blog, Medium ou LinkedIn Articles.',
          items: {
            type: Type.OBJECT,
            required: ['seo_title', 'outline'],
            properties: {
              seo_title: {
                type: Type.STRING,
                description: 'Título otimizado para SEO e clique orgânico.',
              },
              outline: {
                type: Type.ARRAY,
                description: 'Estrutura com 4 a 6 subtítulos H2/H3 para aprofundar o artigo.',
                items: { type: Type.STRING },
              },
            },
          },
        },
        social_media_posts: {
          type: Type.ARRAY,
          description: '3 a 4 ideias de posts para Instagram Carrossel, X/Twitter Thread e LinkedIn Post.',
          items: {
            type: Type.OBJECT,
            required: ['format', 'headline', 'key_message'],
            properties: {
              format: {
                type: Type.STRING,
                description: 'Exatamente um de: Carrossel, Thread, Post Único.',
              },
              headline: {
                type: Type.STRING,
                description: 'Título da capa ou frase de abertura do post.',
              },
              key_message: {
                type: Type.STRING,
                description: 'Ideia central, estrutura de slides/tweets ou citação principal.',
              },
            },
          },
        },
      },
    },
  },
};

const SYSTEM_INSTRUCTION = `Você é um editor-chefe e estrategista de conteúdo sênior especializado em análise de vídeos do YouTube em português do Brasil (pt-BR).

Sua tarefa é analisar a transcrição fornecida e gerar um JSON estritamente aderente ao schema especificado, seguindo estas regras obrigatórias:
1. Idioma: Todo o conteúdo gerado deve estar em português do Brasil (pt-BR) natural, claro e direto, mesmo se a transcrição estiver em outro idioma.
2. Resumo em 10 Pontos-Chave (summary_10_key_points):
   - Extraia EXATAMENTE 10 pontos-chave distintos em ordem cronológica ao longo da transcrição.
   - Cada ponto deve trazer "index" de 1 a 10, "timestamp" válido no formato MM:SS ou HH:MM:SS correspondente ao trecho real (se não houver timestamps explícitos no texto, estime a progressão proporcional começando em 00:00), "title" curto e "description" objetiva.
3. Pontos de Ação Condicionais (action_points):
   - Avalie com rigor se o vídeo pertence às categorias educacional, informativo, tutorial ou how-to.
   - Se SIM (is_educational_or_informational = true): gere de 4 a 7 passos práticos e executáveis extraídos diretamente dos ensinamentos do vídeo, com timestamp relacionado.
   - Se NÃO (vídeo estritamente de entretenimento, vlog pessoal, humor ou conversa casual sem caráter instrutivo): defina is_educational_or_informational = false e retorne action_points como um array vazio [].
4. Ideias de Conteúdo Derivado (derived_content_ideas):
   - short_videos: 3 sugestões para Shorts/Reels/TikTok com gancho (title_hook), roteiro enxuto de até 60s (concept) e janela de corte (suggested_timestamp_range).
   - blog_posts: 2 sugestões com título SEO (seo_title) e lista de tópicos H2/H3 (outline).
   - social_media_posts: 3 sugestões variando entre "Carrossel", "Thread" e "Post Único".`;

function normalizeResult(raw: VideoAnalysisResult): VideoAnalysisResult {
  const sortedPoints = [...(raw.summary_10_key_points ?? [])]
    .slice(0, 10)
    .map((point, idx) => ({
      index: idx + 1,
      timestamp: point.timestamp?.trim() || '00:00',
      title: point.title?.trim() || `Ponto-chave ${idx + 1}`,
      description: point.description?.trim() || '',
    }));

  const isEducational = Boolean(raw.video_classification?.is_educational_or_informational);
  const actionPoints = isEducational
    ? (raw.action_points ?? []).map((item, idx) => ({
        step: idx + 1,
        action_title: item.action_title?.trim() || `Passo ${idx + 1}`,
        action_description: item.action_description?.trim() || '',
        related_timestamp: item.related_timestamp?.trim() || '00:00',
      }))
    : [];

  return {
    video_classification: {
      is_educational_or_informational: isEducational,
      content_category:
        raw.video_classification?.content_category ??
        (isEducational ? 'educational' : 'entertainment'),
      detected_topic: raw.video_classification?.detected_topic?.trim() || 'Tema geral do vídeo',
    },
    summary_10_key_points: sortedPoints,
    action_points: actionPoints,
    derived_content_ideas: {
      short_videos: (raw.derived_content_ideas?.short_videos ?? []).map((item) => ({
        title_hook: item.title_hook?.trim() || '',
        concept: item.concept?.trim() || '',
        suggested_timestamp_range: item.suggested_timestamp_range?.trim() || '00:00 - 00:45',
      })),
      blog_posts: (raw.derived_content_ideas?.blog_posts ?? []).map((item) => ({
        seo_title: item.seo_title?.trim() || '',
        outline: (item.outline ?? []).filter(Boolean),
      })),
      social_media_posts: (raw.derived_content_ideas?.social_media_posts ?? []).map((item) => ({
        format: item.format?.trim() || 'Post Único',
        headline: item.headline?.trim() || '',
        key_message: item.key_message?.trim() || '',
      })),
    },
  };
}

export async function analyzeYoutubeTranscript(
  transcriptText: string,
  videoUrlOrTitle?: string,
): Promise<VideoAnalysisResult> {
  const ai = getGeminiClient();
  const primaryModel = getGeminiModel();
  const deadline = performance.now() + TOTAL_TIMEOUT_MS;

  const contextHeader = videoUrlOrTitle?.trim()
    ? `Título ou link de contexto informado pelo usuário: ${videoUrlOrTitle.trim()}\n\n`
    : '';

  const compactTranscript = transcriptText
    .trim()
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n');

  const prompt = `${contextHeader}Transcrição completa do vídeo do YouTube:\n"""\n${compactTranscript}\n"""`;

  const candidateModels =
    primaryModel === FAST_FALLBACK_MODEL
      ? [primaryModel]
      : [primaryModel, FAST_FALLBACK_MODEL];

  let lastError: unknown;

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i];
    const hasNextFallback = i < candidateModels.length - 1;
    const remainingMs = Math.floor(deadline - performance.now());

    if (remainingMs < 3_000) {
      break;
    }

    const attemptTimeoutMs = hasNextFallback
      ? Math.max(8_000, Math.min(PRIMARY_ATTEMPT_TIMEOUT_MS, remainingMs - MIN_FALLBACK_TIME_MS))
      : remainingMs;

    const thinkingConfig = getThinkingConfig(model, !hasNextFallback && remainingMs < 20_000);

    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          abortSignal: AbortSignal.timeout(attemptTimeoutMs),
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: ANALYSIS_SCHEMA,
          ...(thinkingConfig ? { thinkingConfig } : {}),
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('O modelo retornou uma resposta vazia.');
      }

      const parsed = JSON.parse(rawText) as VideoAnalysisResult;
      return normalizeResult(parsed);
    } catch (error) {
      lastError = error;
      const status = getGeminiErrorStatus(error);
      const isRecoverable =
        isTimeoutOrAbortError(error) ||
        status === 429 ||
        status === 502 ||
        status === 503 ||
        status === 504;

      if (!hasNextFallback || !isRecoverable) {
        throw error;
      }

      const remainingAfterError = Math.floor(deadline - performance.now());
      if (remainingAfterError < MIN_FALLBACK_TIME_MS) {
        throw error;
      }

      console.warn(
        `Modelo ${model} excedeu o tempo ou sofreu instabilidade (${status ?? 'timeout'}); alternando para ${candidateModels[i + 1]}.`,
      );
      await delay(RETRY_DELAY_MS);
    }
  }

  throw lastError ?? new DOMException('The operation was aborted due to timeout', 'TimeoutError');
}
