import { handleGetCurrentUser } from '../../server/handlers.ts';
import {
  getAuthorizationHeader,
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

  const result = await handleGetCurrentUser(getAuthorizationHeader(req));
  sendJson(res, result.status, result.body);
}
