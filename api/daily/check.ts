import { PROMPT_MAP } from '../../shared/questions.ts';
import { buildPromptLookup, matchAnswer } from '../../shared/scoring.ts';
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
    const body = await readJsonBody<{ promptId?: string; word?: string }>(req);
    const prompt = body.promptId ? PROMPT_MAP.get(body.promptId) : undefined;
    if (!prompt || typeof body.word !== 'string') {
      sendJson(res, 400, { ok: false, reason: 'invalid' });
      return;
    }

    const lookup = buildPromptLookup(prompt);
    const matched = matchAnswer(body.word, lookup);
    if (!matched) {
      sendJson(res, 200, { ok: false, reason: 'invalid' });
      return;
    }

    sendJson(res, 200, { ok: true, canonical: matched.canonical });
  } catch (err) {
    sendError(res, err);
  }
}
