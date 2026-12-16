import {
  applyCors,
  sendError,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/http.ts';
import { findQuickPlayRoom } from '../../server/roomService.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const found = await findQuickPlayRoom();
    if (found) {
      sendJson(res, 200, { action: 'join', code: found.code });
    } else {
      sendJson(res, 200, { action: 'create' });
    }
  } catch (err) {
    sendError(res, err);
  }
}
