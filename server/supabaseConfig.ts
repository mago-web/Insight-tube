export interface SupabaseEndpoints {
  baseUrl: string;
  restUrl: string;
  authUrl: string;
  apiKey: string;
}

const URL_PLACEHOLDERS = ['YOUR_PROJECT_REF', 'SEU_PROJETO'];
const KEY_PLACEHOLDERS = ['YOUR_SUPABASE_API_KEY', 'SUA_CHAVE_SUPABASE_AQUI'];

function cleanEnvValue(raw: string | undefined, placeholders: string[]): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!cleaned) return undefined;
  if (placeholders.some((p) => cleaned.includes(p))) return undefined;
  return cleaned;
}

function resolveSupabaseUrl(): string | undefined {
  const candidates = [
    process.env.SUPABASE_REST_URL,
    process.env.SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.VITE_SUPABASE_URL,
  ];

  for (const raw of candidates) {
    const cleaned = cleanEnvValue(raw, URL_PLACEHOLDERS);
    if (cleaned) return cleaned;
  }
  return undefined;
}

function resolveSupabaseApiKey(): string | undefined {
  const candidates = [
    process.env.SUPABASE_API_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    process.env.VITE_SUPABASE_ANON_KEY,
  ];

  for (const raw of candidates) {
    const cleaned = cleanEnvValue(raw, KEY_PLACEHOLDERS);
    if (cleaned) return cleaned;
  }
  return undefined;
}

export function getSupabaseConfigDiagnostics(): {
  supabaseUrlConfigured: boolean;
  supabaseKeyConfigured: boolean;
  supabaseConfigured: boolean;
} {
  const supabaseUrlConfigured = Boolean(resolveSupabaseUrl());
  const supabaseKeyConfigured = Boolean(resolveSupabaseApiKey());
  return {
    supabaseUrlConfigured,
    supabaseKeyConfigured,
    supabaseConfigured: supabaseUrlConfigured && supabaseKeyConfigured,
  };
}

export function getSupabaseEndpoints(): SupabaseEndpoints | null {
  const rawUrl = resolveSupabaseUrl();
  const apiKey = resolveSupabaseApiKey();

  if (!rawUrl || !apiKey) {
    return null;
  }

  const baseUrl = rawUrl
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/auth\/v1\/?$/i, '')
    .replace(/\/+$/, '');

  return {
    baseUrl,
    restUrl: `${baseUrl}/rest/v1`,
    authUrl: `${baseUrl}/auth/v1`,
    apiKey,
  };
}
