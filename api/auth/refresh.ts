import { handleRefreshSession } from '../../server/handlers.ts';
import {
  readJsonBody,
  sendJson,
  sendMethodNotAllowed,
  type VercelRequest,
  type VercelResponse,
} from '../../server/vercelAdapter.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    sendMethodNotAllowed(res, ['POST']);
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await handleRefreshSession(body);
    sendJson(res, result.status, result.body);
  } catch {
    sendJson(res, 400, { error: 'Corpo JSON inválido na requisição.' });
  }
}
