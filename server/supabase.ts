import type { SavedAnalysisEntry, VideoAnalysisResult } from '../src/types/analysis.ts';

export interface SupabaseStatus {
  configured: boolean;
  connected: boolean;
  tableReady: boolean;
  errorCode?: string;
  message?: string;
}

interface SupabaseRow {
  id: string;
  created_at: string;
  video_url_or_title: string;
  transcript_excerpt: string;
  transcript_length: number;
  result: VideoAnalysisResult;
  completed_steps: number[] | null;
}

function getSupabaseConfig(): { restUrl: string; apiKey: string } | null {
  const rawUrl = process.env.SUPABASE_REST_URL?.trim();
  const apiKey = process.env.SUPABASE_API_KEY?.trim();

  if (!rawUrl || !apiKey) {
    return null;
  }

  const normalizedUrl = rawUrl.replace(/\/+$/, '');
  return { restUrl: normalizedUrl, apiKey };
}

function buildHeaders(apiKey: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    'Content-Type': 'application/json',
    ...extra,
  };

  // Legacy JWT keys (anon/service_role) use Authorization Bearer; sb_publishable_* keys must only use apikey.
  if (apiKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  return headers;
}

function mapRowToEntry(row: SupabaseRow): SavedAnalysisEntry {
  return {
    id: row.id,
    createdAt: row.created_at,
    videoUrlOrTitle: row.video_url_or_title ?? '',
    transcriptExcerpt: row.transcript_excerpt ?? '',
    transcriptLength: Number(row.transcript_length ?? 0),
    result: row.result,
    completedSteps: Array.isArray(row.completed_steps) ? row.completed_steps : [],
  };
}

function parseSupabaseError(bodyText: string): { code?: string; message?: string } {
  try {
    const parsed = JSON.parse(bodyText) as { code?: string; message?: string };
    return { code: parsed.code, message: parsed.message };
  } catch {
    return { message: bodyText || 'Erro desconhecido no Supabase.' };
  }
}

export async function checkSupabaseStatus(): Promise<SupabaseStatus> {
  const config = getSupabaseConfig();
  if (!config) {
    return {
      configured: false,
      connected: false,
      tableReady: false,
      message: 'Variáveis SUPABASE_REST_URL e SUPABASE_API_KEY não configuradas.',
    };
  }

  try {
    const response = await fetch(`${config.restUrl}/video_analyses?select=id&limit=1`, {
      method: 'GET',
      headers: buildHeaders(config.apiKey),
    });

    if (response.ok) {
      return {
        configured: true,
        connected: true,
        tableReady: true,
      };
    }

    const bodyText = await response.text();
    const err = parseSupabaseError(bodyText);

    if (err.code === 'PGRST205') {
      return {
        configured: true,
        connected: true,
        tableReady: false,
        errorCode: 'PGRST205',
        message: 'Conexão autenticada, mas a tabela public.video_analyses ainda não existe no Supabase.',
      };
    }

    return {
      configured: true,
      connected: false,
      tableReady: false,
      errorCode: err.code,
      message: err.message || `Falha HTTP ${response.status} ao consultar Supabase.`,
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      tableReady: false,
      message: error instanceof Error ? error.message : 'Erro de rede ao conectar com o Supabase.',
    };
  }
}

export async function listAnalysesFromSupabase(limit = 30): Promise<{
  items: SavedAnalysisEntry[];
  status: SupabaseStatus;
}> {
  const config = getSupabaseConfig();
  if (!config) {
    return {
      items: [],
      status: {
        configured: false,
        connected: false,
        tableReady: false,
        message: 'Supabase não configurado.',
      },
    };
  }

  try {
    const url = `${config.restUrl}/video_analyses?select=id,created_at,video_url_or_title,transcript_excerpt,transcript_length,result,completed_steps&order=created_at.desc&limit=${limit}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(config.apiKey),
    });

    if (!response.ok) {
      const bodyText = await response.text();
      const err = parseSupabaseError(bodyText);
      return {
        items: [],
        status: {
          configured: true,
          connected: err.code === 'PGRST205',
          tableReady: false,
          errorCode: err.code,
          message: err.message,
        },
      };
    }

    const rows = (await response.json()) as SupabaseRow[];
    return {
      items: Array.isArray(rows) ? rows.map(mapRowToEntry) : [],
      status: {
        configured: true,
        connected: true,
        tableReady: true,
      },
    };
  } catch (error) {
    return {
      items: [],
      status: {
        configured: true,
        connected: false,
        tableReady: false,
        message: error instanceof Error ? error.message : 'Erro ao listar análises no Supabase.',
      },
    };
  }
}

export async function saveAnalysisToSupabase(entry: SavedAnalysisEntry): Promise<{
  saved: boolean;
  status: SupabaseStatus;
}> {
  const config = getSupabaseConfig();
  if (!config) {
    return {
      saved: false,
      status: { configured: false, connected: false, tableReady: false },
    };
  }

  try {
    const response = await fetch(`${config.restUrl}/video_analyses`, {
      method: 'POST',
      signal: AbortSignal.timeout(5_000),
      headers: buildHeaders(config.apiKey, { Prefer: 'return=minimal' }),
      body: JSON.stringify({
        id: entry.id,
        created_at: entry.createdAt,
        video_url_or_title: entry.videoUrlOrTitle,
        transcript_excerpt: entry.transcriptExcerpt,
        transcript_length: entry.transcriptLength,
        result: entry.result,
        completed_steps: entry.completedSteps,
      }),
    });

    if (response.ok) {
      return {
        saved: true,
        status: { configured: true, connected: true, tableReady: true },
      };
    }

    const bodyText = await response.text();
    const err = parseSupabaseError(bodyText);
    return {
      saved: false,
      status: {
        configured: true,
        connected: err.code === 'PGRST205',
        tableReady: err.code !== 'PGRST205' ? false : false,
        errorCode: err.code,
        message: err.message,
      },
    };
  } catch (error) {
    return {
      saved: false,
      status: {
        configured: true,
        connected: false,
        tableReady: false,
        message: error instanceof Error ? error.message : 'Erro ao salvar no Supabase.',
      },
    };
  }
}

export async function updateCompletedStepsInSupabase(
  id: string,
  completedSteps: number[],
): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const response = await fetch(
      `${config.restUrl}/video_analyses?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: buildHeaders(config.apiKey, { Prefer: 'return=minimal' }),
        body: JSON.stringify({ completed_steps: completedSteps }),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export async function deleteAnalysisFromSupabase(id: string): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const response = await fetch(
      `${config.restUrl}/video_analyses?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: buildHeaders(config.apiKey, { Prefer: 'return=minimal' }),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}
