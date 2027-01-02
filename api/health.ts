import { isAiWebhookConfigured } from '../server/aiWebhook.ts';
import { getSupabaseConfigDiagnostics } from '../server/supabaseConfig.ts';
import {
  sendJson,
  sendMethodNotAllowed,
  type VercelRequest,
  type VercelResponse,
} from '../server/vercelAdapter.ts';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    sendMethodNotAllowed(res, ['GET']);
    return;
  }
  sendJson(res, 200, {
    ok: true,
    aiWebhookConfigured: isAiWebhookConfigured(),
    ...getSupabaseConfigDiagnostics(),
  });
}
