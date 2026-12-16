import {
  applyCors,
  sendError,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/http.ts';
import { getPublicRooms } from '../../server/roomService.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const rooms = await getPublicRooms();
    sendJson(res, 200, { rooms });
  } catch (err) {
    sendError(res, err);
  }
}
