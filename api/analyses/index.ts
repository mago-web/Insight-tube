import { handleListAnalyses } from '../../server/handlers.ts';
import {
  sendJson,
  sendMethodNotAllowed,
  type VercelRequest,
  type VercelResponse,
} from '../../server/vercelAdapter.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    sendMethodNotAllowed(res, ['GET']);
    return;
  }

  const result = await handleListAnalyses();
  sendJson(res, result.status, result.body);
}
