import { handleSignOut } from '../../server/handlers.ts';
import {
  getAuthorizationHeader,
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

  const result = await handleSignOut(getAuthorizationHeader(req));
  sendJson(res, result.status, result.body);
}
