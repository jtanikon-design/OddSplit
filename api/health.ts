import { applyCors, sendJson, type ApiRequest, type ApiResponse } from '../server/http.ts';
import { isUpstashConfigured } from '../server/kv.ts';
import { isAblyConfigured } from '../server/realtime.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    service: 'oddsplit-serverless',
    redisConfigured: isUpstashConfigured(),
    ablyConfigured: isAblyConfigured(),
    timestamp: Date.now(),
  });
}
