import type { VideoAnalysisResult } from '../src/types/analysis.ts';

/**
 * Integração de IA via webhook (ex.: cenário do Make).
 *
 * O servidor NÃO chama mais a API de IA diretamente. Em vez disso, envia a
 * transcrição para o webhook configurado em AI_WEBHOOK_URL, que deve
 * responder com um JSON no formato de VideoAnalysisResult.
 */

// Na Vercel (maxDuration 60s), reserva ~10s para auth, Supabase e overhead.
const WEBHOOK_TIMEOUT_MS = process.env.VERCEL ? 50_000 : 120_000;

export class AiWebhookError extends Error {
  constructor(
    public readonly code:
      | 'AI_WEBHOOK_URL_MISSING'
      | 'AI_WEBHOOK_HTTP_ERROR'
      | 'AI_WEBHOOK_NO_RESPONSE_MODULE'
      | 'AI_WEBHOOK_INVALID_JSON'
      | 'AI_WEBHOOK_INVALID_SHAPE',
    message: string,
    public readonly httpStatus?: number,
  ) {
    super(`${code}: ${message}`);
    this.name = 'AiWebhookError';
  }
}

export function isTimeoutOrAbortError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const name = 'name' in error && typeof error.name === 'string' ? error.name : '';
  const message =
    'message' in error && typeof error.message === 'string' ? error.message.toLowerCase() : '';
  return (
    name === 'TimeoutError' ||
    name === 'AbortError' ||
    message.includes('aborted due to timeout') ||
    message.includes('operation was aborted')
  );
}

function getWebhookUrl(): string | undefined {
  const raw = process.env.AI_WEBHOOK_URL?.trim().replace(/^["']|["']$/g, '').trim();
  if (!raw || raw === 'SUA_URL_DO_WEBHOOK_AQUI') return undefined;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function isAiWebhookConfigured(): boolean {
  return Boolean(getWebhookUrl());
}

/** JSON Schema do resultado esperado, enviado ao webhook como referência. */
export const ANALYSIS_RESPONSE_SCHEMA = {
  type: 'object',
  required: ['video_classification', 'summary_10_key_points', 'action_points', 'derived_content_ideas'],
  properties: {
    video_classification: {
      type: 'object',
      required: ['is_educational_or_informational', 'content_category', 'detected_topic'],
      properties: {
        is_educational_or_informational: { type: 'boolean' },
        content_category: {
          type: 'string',
          enum: ['educational', 'informational', 'tutorial', 'how-to', 'entertainment', 'vlog', 'other'],
        },
        detected_topic: { type: 'string' },
      },
    },
    summary_10_key_points: {
      type: 'array',
      items: {
        type: 'object',
        required: ['index', 'timestamp', 'title', 'description'],
        properties: {
          index: { type: 'integer' },
          timestamp: { type: 'string', description: 'MM:SS ou HH:MM:SS' },
          title: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
    action_points: {
      type: 'array',
      items: {
        type: 'object',
        required: ['step', 'action_title', 'action_description', 'related_timestamp'],
        properties: {
          step: { type: 'integer' },
          action_title: { type: 'string' },
          action_description: { type: 'string' },
          related_timestamp: { type: 'string' },
        },
      },
    },
    derived_content_ideas: {
      type: 'object',
      required: ['short_videos', 'blog_posts', 'social_media_posts'],
      properties: {
        short_videos: {
          type: 'array',
          items: {
            type: 'object',
            required: ['title_hook', 'concept', 'suggested_timestamp_range'],
            properties: {
              title_hook: { type: 'string' },
              concept: { type: 'string' },
              suggested_timestamp_range: { type: 'string' },
            },
          },
        },
        blog_posts: {
          type: 'array',
          items: {
            type: 'object',
            required: ['seo_title', 'outline'],
            properties: {
              seo_title: { type: 'string' },
              outline: { type: 'array', items: { type: 'string' } },
            },
          },
        },
        social_media_posts: {
          type: 'array',
          items: {
            type: 'object',
            required: ['format', 'headline', 'key_message'],
            properties: {
              format: { type: 'string', enum: ['Carrossel', 'Thread', 'Post Único'] },
              headline: { type: 'string' },
              key_message: { type: 'string' },
            },
          },
        },
      },
    },
  },
} as const;

export const SYSTEM_INSTRUCTION = `Você é um editor-chefe e estrategista de conteúdo sênior especializado em análise de vídeos do YouTube em português do Brasil (pt-BR).

Sua tarefa é analisar a transcrição fornecida e responder SOMENTE com um JSON válido (sem markdown, sem texto extra), estritamente aderente ao schema em "response_schema", seguindo estas regras obrigatórias:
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
  const sortedPoints = [...(raw.summary_10_key_points ?? [])].slice(0, 10).map((point, idx) => ({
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
        raw.video_classification?.content_category ?? (isEducational ? 'educational' : 'entertainment'),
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function looksLikeAnalysis(value: unknown): value is VideoAnalysisResult {
  return (
    isRecord(value) &&
    Array.isArray(value.summary_10_key_points) &&
    isRecord(value.video_classification)
  );
}

/** Tenta converter uma string (possivelmente com ```json ... ```) em JSON. */
function tryParseJsonString(text: string): unknown {
  const trimmed = text.trim().replace(/^\uFEFF/, '');
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    // Último recurso: extrai o primeiro objeto JSON do texto.
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        return undefined;
      }
    }
    return undefined;
  }
}

/**
 * Localiza o objeto de análise na resposta do webhook. Aceita o objeto direto,
 * uma string JSON, ou o resultado encapsulado em chaves comuns
 * (result, data, output, response, analysis, text, content, body).
 */
function extractAnalysis(payload: unknown, depth = 0): VideoAnalysisResult | undefined {
  if (depth > 4 || payload === undefined || payload === null) return undefined;

  if (typeof payload === 'string') {
    return extractAnalysis(tryParseJsonString(payload), depth + 1);
  }

  if (Array.isArray(payload)) {
    return payload.length > 0 ? extractAnalysis(payload[0], depth + 1) : undefined;
  }

  if (looksLikeAnalysis(payload)) return payload;

  if (isRecord(payload)) {
    for (const key of ['result', 'data', 'output', 'response', 'analysis', 'text', 'content', 'body']) {
      if (key in payload) {
        const found = extractAnalysis(payload[key], depth + 1);
        if (found) return found;
      }
    }
  }

  return undefined;
}

export async function analyzeYoutubeTranscript(
  transcriptText: string,
  videoUrlOrTitle?: string,
): Promise<VideoAnalysisResult> {
  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) {
    throw new AiWebhookError(
      'AI_WEBHOOK_URL_MISSING',
      'Variável de ambiente AI_WEBHOOK_URL não configurada no servidor.',
    );
  }

  const context = videoUrlOrTitle?.trim() ?? '';
  const compactTranscript = transcriptText.trim().replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  const contextHeader = context ? `Título ou link de contexto informado pelo usuário: ${context}\n\n` : '';
  const prompt = `${contextHeader}Transcrição completa do vídeo do YouTube:\n"""\n${compactTranscript}\n"""`;

  const requestBody = {
    request_id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    language: 'pt-BR',
    video_url_or_title: context,
    transcript_text: compactTranscript,
    system_instruction: SYSTEM_INSTRUCTION,
    prompt,
    response_schema: ANALYSIS_RESPONSE_SCHEMA,
  };

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
  });

  const rawText = (await response.text()).trim();

  if (!response.ok) {
    throw new AiWebhookError(
      'AI_WEBHOOK_HTTP_ERROR',
      `Webhook respondeu com status ${response.status}: ${rawText.slice(0, 200)}`,
      response.status,
    );
  }

  // O Make responde "Accepted" quando o cenário não tem o módulo "Webhook response".
  if (/^accepted$/i.test(rawText)) {
    throw new AiWebhookError(
      'AI_WEBHOOK_NO_RESPONSE_MODULE',
      'O webhook aceitou a requisição, mas não devolveu o resultado. Adicione um módulo "Webhook response" ao cenário.',
    );
  }

  if (!rawText) {
    throw new AiWebhookError('AI_WEBHOOK_INVALID_JSON', 'O webhook retornou uma resposta vazia.');
  }

  const parsed = tryParseJsonString(rawText);
  if (parsed === undefined) {
    throw new AiWebhookError(
      'AI_WEBHOOK_INVALID_JSON',
      `O webhook não retornou um JSON válido: ${rawText.slice(0, 200)}`,
    );
  }

  const analysis = extractAnalysis(parsed);
  if (!analysis) {
    throw new AiWebhookError(
      'AI_WEBHOOK_INVALID_SHAPE',
      'O JSON retornado pelo webhook não contém os campos esperados (video_classification, summary_10_key_points...).',
    );
  }

  return normalizeResult(analysis);
}
