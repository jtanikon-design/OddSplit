import type { RoomSettings } from '../../shared/types.ts';
import {
  applyCors,
  getQueryParam,
  readJsonBody,
  sendError,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/http.ts';
import {
  createRoom,
  finalizeRound,
  getRoomSnapshotForPlayer,
  heartbeatAndSyncPresence,
  joinRoom,
  kickPlayer,
  leaveRoom,
  nextRound,
  playAgain,
  startGame,
  submitWord,
  updateSettings,
} from '../../server/roomService.ts';

function resolveAction(req: ApiRequest): string {
  const fromParams = req.params?.action;
  if (typeof fromParams === 'string' && fromParams) return fromParams.toLowerCase();

  const fromQuery = req.query?.action;
  if (typeof fromQuery === 'string' && fromQuery) return fromQuery.toLowerCase();
  if (Array.isArray(fromQuery) && fromQuery[0]) return fromQuery[0].toLowerCase();

  const rawPath = (req.url || '').split('?')[0];
  const segments = rawPath.split('/').filter(Boolean);
  return (segments[segments.length - 1] || '').toLowerCase();
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;

  const action = resolveAction(req);
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  try {
    if (action === 'state') {
      if (req.method !== 'GET' && req.method !== 'POST') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }
      let code = getQueryParam(req, 'code');
      let playerToken = getQueryParam(req, 'playerToken');
      if (req.method === 'POST') {
        const body = await readJsonBody<{ code?: string; playerToken?: string }>(req);
        if (typeof body.code === 'string') code = body.code;
        if (typeof body.playerToken === 'string') playerToken = body.playerToken;
      }
      const snapshot = await getRoomSnapshotForPlayer({ code, playerToken });
      sendJson(res, 200, { snapshot });
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const body = await readJsonBody<{
      code?: string;
      nickname?: string;
      playerToken?: string;
      clientId?: string;
      settings?: Partial<RoomSettings>;
      targetPlayerId?: string;
      word?: string;
      roundNumber?: number;
      syncPresence?: boolean;
      recentPromptIds?: string[];
    }>(req);

    switch (action) {
      case 'create': {
        const result = await createRoom({
          nickname: body.nickname,
          playerToken: body.playerToken,
          clientId: body.clientId,
          settings: body.settings,
        });
        sendJson(res, 200, result);
        return;
      }
      case 'join': {
        const result = await joinRoom({
          code: body.code,
          nickname: body.nickname,
          playerToken: body.playerToken,
          clientId: body.clientId,
        });
        sendJson(res, 200, result);
        return;
      }
      case 'settings': {
        const snapshot = await updateSettings({
          code: body.code,
          playerToken: body.playerToken,
          settings: body.settings,
        });
        sendJson(res, 200, { snapshot });
        return;
      }
      case 'kick': {
        const snapshot = await kickPlayer({
          code: body.code,
          playerToken: body.playerToken,
          targetPlayerId: body.targetPlayerId,
        });
        sendJson(res, 200, { snapshot });
        return;
      }
      case 'start': {
        const snapshot = await startGame({
          code: body.code,
          playerToken: body.playerToken,
          recentPromptIds: Array.isArray(body.recentPromptIds)
            ? body.recentPromptIds
            : undefined,
        });
        sendJson(res, 200, { snapshot });
        return;
      }
      case 'submit': {
        const result = await submitWord({
          code: body.code,
          playerToken: body.playerToken,
          word: body.word,
        });
        sendJson(res, 200, result);
        return;
      }
      case 'finalize': {
        const result = await finalizeRound({
          code: body.code,
          playerToken: body.playerToken,
          roundNumber:
            typeof body.roundNumber === 'number' ? body.roundNumber : undefined,
        });
        sendJson(res, 200, result);
        return;
      }
      case 'next-round': {
        const snapshot = await nextRound({
          code: body.code,
          playerToken: body.playerToken,
        });
        sendJson(res, 200, { snapshot });
        return;
      }
      case 'play-again': {
        const snapshot = await playAgain({
          code: body.code,
          playerToken: body.playerToken,
        });
        sendJson(res, 200, { snapshot });
        return;
      }
      case 'leave': {
        const result = await leaveRoom({
          code: body.code,
          playerToken: body.playerToken,
        });
        sendJson(res, 200, result);
        return;
      }
      case 'heartbeat': {
        const result = await heartbeatAndSyncPresence({
          code: body.code,
          playerToken: body.playerToken,
          syncPresence: Boolean(body.syncPresence),
        });
        sendJson(res, 200, result);
        return;
      }
      default:
        sendJson(res, 404, { error: 'Unknown room action', code: 'NOT_FOUND' });
    }
  } catch (err) {
    sendError(res, err);
  }
}
