import { handleDeleteAnalysis, handleUpdateAnalysisSteps } from '../../server/handlers.ts';
import {
  getAuthorizationHeader,
  getQueryParam,
  readJsonBody,
  sendJson,
  sendMethodNotAllowed,
  type VercelRequest,
  type VercelResponse,
} from '../../server/vercelAdapter.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = getQueryParam(req, 'id');
  const authHeader = getAuthorizationHeader(req);

  if (req.method === 'PATCH') {
    try {
      const body = await readJsonBody(req);
      const result = await handleUpdateAnalysisSteps(id, body, authHeader);
      sendJson(res, result.status, result.body);
    } catch {
      sendJson(res, 400, { error: 'Corpo JSON inválido na requisição.' });
    }
    return;
  }

  if (req.method === 'DELETE') {
    const result = await handleDeleteAnalysis(id, authHeader);
    sendJson(res, result.status, result.body);
    return;
  }

  sendMethodNotAllowed(res, ['PATCH', 'DELETE']);
}
