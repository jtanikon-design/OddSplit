import {
  evaluateAndSaveDailyChallenge,
  type DailyRoundSubmission,
} from '../../server/dailyStore.ts';
import {
  applyCors,
  readJsonBody,
  sendError,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readJsonBody<{
      nickname?: string;
      rounds?: DailyRoundSubmission[];
    }>(req);

    if (!Array.isArray(body.rounds)) {
      sendJson(res, 400, { error: 'Invalid submission payload' });
      return;
    }

    const result = await evaluateAndSaveDailyChallenge(
      typeof body.nickname === 'string' ? body.nickname : 'Player',
      body.rounds
    );
    sendJson(res, 200, result);
  } catch (err) {
    sendError(res, err);
  }
}
