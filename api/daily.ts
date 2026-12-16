import { getDailyChallengeInfo } from '../server/dailyStore.ts';
import {
  applyCors,
  sendError,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const info = await getDailyChallengeInfo();
    sendJson(res, 200, info);
  } catch (err) {
    sendError(res, err);
  }
}
