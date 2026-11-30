import type { AuthSessionPayload, AuthUser } from '../src/types/analysis.ts';

interface SupabaseAuthConfig {
  authUrl: string;
  apiKey: string;
}

interface GoTrueUser {
  id?: string;
  email?: string;
  user_metadata?: {
    full_name?: string;
    name?: string;
  };
}

interface GoTrueSessionResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  user?: GoTrueUser;
  id?: string;
  email?: string;
  user_metadata?: GoTrueUser['user_metadata'];
  error?: string;
  error_description?: string;
  msg?: string;
  message?: string;
  error_code?: string;
}

export function getSupabaseAuthConfig(): SupabaseAuthConfig | null {
  const rawBase = process.env.SUPABASE_URL?.trim() || process.env.SUPABASE_REST_URL?.trim();
  const apiKey = process.env.SUPABASE_API_KEY?.trim().replace(/^["']|["']$/g, '').trim();

  if (!rawBase || !apiKey) {
    return null;
  }

  const cleanBase = rawBase
    .replace(/^["']|["']$/g, '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');

  return {
    authUrl: `${cleanBase}/auth/v1`,
    apiKey,
  };
}

function mapGoTrueUser(raw?: GoTrueUser | null): AuthUser | null {
  if (!raw?.id || !raw?.email) return null;
  const fullName = raw.user_metadata?.full_name || raw.user_metadata?.name;
  return {
    id: raw.id,
    email: raw.email,
    ...(fullName ? { fullName } : {}),
  };
}

function translateAuthError(payload: GoTrueSessionResponse, fallback: string): string {
  const code = (payload.error_code || payload.error || '').toLowerCase();
  const rawMsg = (payload.msg || payload.error_description || payload.message || '').toLowerCase();

  if (code === 'invalid_credentials' || rawMsg.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.';
  }
  if (code === 'email_not_confirmed' || rawMsg.includes('email not confirmed')) {
    return 'Confirme seu e-mail pelo link enviado na sua caixa de entrada antes de entrar.';
  }
  if (
    code === 'user_already_exists' ||
    rawMsg.includes('already registered') ||
    rawMsg.includes('already exists')
  ) {
    return 'Este e-mail já possui cadastro. Faça login na aba Entrar.';
  }
  if (code === 'weak_password' || rawMsg.includes('password should be at least')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (code === 'over_email_send_rate_limit' || rawMsg.includes('rate limit')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  if (rawMsg.includes('invalid email') || code === 'validation_failed') {
    return 'Informe um endereço de e-mail válido.';
  }
  if (code === 'signup_disabled' || rawMsg.includes('signups not allowed')) {
    return 'O cadastro de novos usuários está desabilitado nas configurações do Supabase Auth.';
  }

  return payload.msg || payload.error_description || payload.message || fallback;
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const trimmed = authHeader.trim();
  if (!trimmed.toLowerCase().startsWith('bearer ')) return null;
  const token = trimmed.slice(7).trim();
  return token.length > 10 ? token : null;
}

export async function verifySupabaseAccessToken(accessToken: string): Promise<AuthUser | null> {
  const config = getSupabaseAuthConfig();
  if (!config || !accessToken) {
    return null;
  }

  try {
    const response = await fetch(`${config.authUrl}/user`, {
      method: 'GET',
      headers: {
        apikey: config.apiKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as GoTrueUser;
    return mapGoTrueUser(data);
  } catch {
    return null;
  }
}

export async function signInWithSupabase(
  email: string,
  password: string,
): Promise<{ ok: true; session: AuthSessionPayload } | { ok: false; status: number; error: string }> {
  const config = getSupabaseAuthConfig();
  if (!config) {
    return {
      ok: false,
      status: 500,
      error: 'Configuração do Supabase ausente no servidor (SUPABASE_REST_URL / SUPABASE_API_KEY).',
    };
  }

  try {
    const response = await fetch(`${config.authUrl}/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: config.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = (await response.json().catch(() => ({}))) as GoTrueSessionResponse;

    if (!response.ok) {
      return {
        ok: false,
        status: response.status >= 400 && response.status < 500 ? response.status : 401,
        error: translateAuthError(data, 'Não foi possível entrar na sua conta.'),
      };
    }

    const user = mapGoTrueUser(data.user);
    if (!data.access_token || !user) {
      return {
        ok: false,
        status: 502,
        error: 'Resposta inesperada do servidor de autenticação Supabase.',
      };
    }

    return {
      ok: true,
      session: {
        user,
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt:
          data.expires_at ??
          (data.expires_in ? Math.floor(Date.now() / 1000) + data.expires_in : undefined),
      },
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Falha de conexão com o Supabase Auth. Tente novamente em instantes.',
    };
  }
}

export async function signUpWithSupabase(
  email: string,
  password: string,
  fullName?: string,
): Promise<
  | { ok: true; session: AuthSessionPayload; requiresEmailConfirmation: false }
  | { ok: true; user: AuthUser; requiresEmailConfirmation: true; message: string }
  | { ok: false; status: number; error: string }
> {
  const config = getSupabaseAuthConfig();
  if (!config) {
    return {
      ok: false,
      status: 500,
      error: 'Configuração do Supabase ausente no servidor (SUPABASE_REST_URL / SUPABASE_API_KEY).',
    };
  }

  try {
    const bodyPayload: Record<string, unknown> = { email, password };
    if (fullName?.trim()) {
      bodyPayload.data = { full_name: fullName.trim() };
    }

    const response = await fetch(`${config.authUrl}/signup`, {
      method: 'POST',
      headers: {
        apikey: config.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = (await response.json().catch(() => ({}))) as GoTrueSessionResponse;

    if (!response.ok) {
      return {
        ok: false,
        status: response.status >= 400 && response.status < 500 ? response.status : 400,
        error: translateAuthError(data, 'Não foi possível criar a conta.'),
      };
    }

    const rawUser: GoTrueUser = data.user ?? {
      id: data.id,
      email: data.email,
      user_metadata: data.user_metadata,
    };
    const user = mapGoTrueUser(rawUser);

    if (data.access_token && user) {
      return {
        ok: true,
        requiresEmailConfirmation: false,
        session: {
          user,
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          expiresAt:
            data.expires_at ??
            (data.expires_in ? Math.floor(Date.now() / 1000) + data.expires_in : undefined),
        },
      };
    }

    return {
      ok: true,
      requiresEmailConfirmation: true,
      user: user ?? { id: 'pending', email },
      message:
        'Conta criada! Verifique sua caixa de entrada e clique no link de confirmação enviado pelo Supabase para fazer login.',
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Falha de conexão com o Supabase Auth ao criar conta.',
    };
  }
}

export async function refreshSupabaseSession(
  refreshToken: string,
): Promise<{ ok: true; session: AuthSessionPayload } | { ok: false; status: number; error: string }> {
  const config = getSupabaseAuthConfig();
  if (!config) {
    return {
      ok: false,
      status: 500,
      error: 'Configuração do Supabase ausente no servidor.',
    };
  }

  try {
    const response = await fetch(`${config.authUrl}/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: config.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    const data = (await response.json().catch(() => ({}))) as GoTrueSessionResponse;
    if (!response.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Sua sessão expirou. Faça login novamente.',
      };
    }

    const user = mapGoTrueUser(data.user);
    if (!data.access_token || !user) {
      return {
        ok: false,
        status: 401,
        error: 'Não foi possível renovar a sessão.',
      };
    }

    return {
      ok: true,
      session: {
        user,
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? refreshToken,
        expiresAt:
          data.expires_at ??
          (data.expires_in ? Math.floor(Date.now() / 1000) + data.expires_in : undefined),
      },
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Erro ao renovar sessão no Supabase.',
    };
  }
}

export async function signOutFromSupabase(accessToken: string): Promise<boolean> {
  const config = getSupabaseAuthConfig();
  if (!config || !accessToken) return false;

  try {
    const response = await fetch(`${config.authUrl}/logout`, {
      method: 'POST',
      headers: {
        apikey: config.apiKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    return response.ok || response.status === 204;
  } catch {
    return false;
  }
}
