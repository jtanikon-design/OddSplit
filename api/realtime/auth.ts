import {
  applyCors,
  getQueryParam,
  readJsonBody,
  sendError,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/http.ts';
import { createScopedAblyTokenRequest } from '../../server/realtime.ts';
import { authorizeRealtime } from '../../server/roomService.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    let code = getQueryParam(req, 'code');
    let playerToken = getQueryParam(req, 'playerToken');

    if (req.method === 'POST') {
      const body = await readJsonBody<{ code?: string; playerToken?: string }>(req);
      if (typeof body.code === 'string' && body.code.trim()) code = body.code;
      if (typeof body.playerToken === 'string' && body.playerToken.trim()) {
        playerToken = body.playerToken;
      }
    }

    const authHeader = req.headers.authorization;
    if (!playerToken && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      playerToken = authHeader.slice(7).trim();
    }

    const { roomCode, playerId } = await authorizeRealtime({ code, playerToken });
    const tokenRequest = await createScopedAblyTokenRequest(roomCode, playerId);

    res.setHeader('Cache-Control', 'no-store, max-age=0');
    sendJson(res, 200, tokenRequest);
  } catch (err) {
    sendError(res, err);
  }
}
