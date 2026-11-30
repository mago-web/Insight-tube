import type { SavedAnalysisEntry, VideoAnalysisResult } from '../src/types/analysis.ts';

export interface SupabaseStatus {
  configured: boolean;
  connected: boolean;
  tableReady: boolean;
  schemaMigrationNeeded?: boolean;
  errorCode?: string;
  message?: string;
}

interface SupabaseRow {
  id: string;
  user_id?: string | null;
  created_at: string;
  video_url_or_title: string;
  transcript_excerpt: string;
  transcript_length: number;
  result: VideoAnalysisResult;
  completed_steps: number[] | null;
}

function getSupabaseConfig(): { restUrl: string; apiKey: string } | null {
  const rawUrl = process.env.SUPABASE_REST_URL?.trim();
  const apiKey = process.env.SUPABASE_API_KEY?.trim().replace(/^["']|["']$/g, '').trim();

  if (!rawUrl || !apiKey) {
    return null;
  }

  const normalizedUrl = rawUrl.replace(/^["']|["']$/g, '').trim().replace(/\/+$/, '');
  return { restUrl: normalizedUrl, apiKey };
}

function buildHeaders(
  apiKey: string,
  userAccessToken?: string,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    'Content-Type': 'application/json',
    ...extra,
  };

  if (userAccessToken) {
    headers.Authorization = `Bearer ${userAccessToken}`;
  } else if (apiKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  return headers;
}

function mapRowToEntry(row: SupabaseRow): SavedAnalysisEntry {
  return {
    id: row.id,
    userId: row.user_id ?? undefined,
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

function isMissingUserIdColumnError(err: { code?: string; message?: string }): boolean {
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    (msg.includes('user_id') && (msg.includes('does not exist') || msg.includes('schema cache')))
  );
}

export async function checkSupabaseStatus(userAccessToken?: string): Promise<SupabaseStatus> {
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
    const response = await fetch(`${config.restUrl}/video_analyses?select=id,user_id&limit=1`, {
      method: 'GET',
      headers: buildHeaders(config.apiKey, userAccessToken),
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

    if (isMissingUserIdColumnError(err)) {
      return {
        configured: true,
        connected: true,
        tableReady: false,
        schemaMigrationNeeded: true,
        errorCode: 'MISSING_USER_ID_COLUMN',
        message:
          'Atualize a tabela public.video_analyses no Supabase adicionando a coluna user_id e políticas RLS por usuário.',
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

export async function listAnalysesFromSupabase(
  userId: string,
  userAccessToken: string,
  limit = 30,
): Promise<{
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
    const url = `${config.restUrl}/video_analyses?select=id,user_id,created_at,video_url_or_title,transcript_excerpt,transcript_length,result,completed_steps&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=${limit}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(config.apiKey, userAccessToken),
    });

    if (!response.ok) {
      const bodyText = await response.text();
      const err = parseSupabaseError(bodyText);
      const migrationNeeded = isMissingUserIdColumnError(err);
      return {
        items: [],
        status: {
          configured: true,
          connected: err.code === 'PGRST205' || migrationNeeded,
          tableReady: false,
          schemaMigrationNeeded: migrationNeeded,
          errorCode: migrationNeeded ? 'MISSING_USER_ID_COLUMN' : err.code,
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

export async function saveAnalysisToSupabase(
  entry: SavedAnalysisEntry,
  userId: string,
  userAccessToken: string,
): Promise<{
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
      headers: buildHeaders(config.apiKey, userAccessToken, { Prefer: 'return=minimal' }),
      body: JSON.stringify({
        id: entry.id,
        user_id: userId,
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
    const migrationNeeded = isMissingUserIdColumnError(err);
    return {
      saved: false,
      status: {
        configured: true,
        connected: err.code === 'PGRST205' || migrationNeeded,
        tableReady: false,
        schemaMigrationNeeded: migrationNeeded,
        errorCode: migrationNeeded ? 'MISSING_USER_ID_COLUMN' : err.code,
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
  userId: string,
  userAccessToken: string,
): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const response = await fetch(
      `${config.restUrl}/video_analyses?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        headers: buildHeaders(config.apiKey, userAccessToken, { Prefer: 'return=minimal' }),
        body: JSON.stringify({ completed_steps: completedSteps }),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export async function deleteAnalysisFromSupabase(
  id: string,
  userId: string,
  userAccessToken: string,
): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;

  try {
    const response = await fetch(
      `${config.restUrl}/video_analyses?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'DELETE',
        headers: buildHeaders(config.apiKey, userAccessToken, { Prefer: 'return=minimal' }),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}
