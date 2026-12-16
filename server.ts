import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer } from 'ws';
import { buildPromptLookup, matchAnswer } from './shared/scoring.ts';
import { PROMPT_MAP } from './shared/questions.ts';
import type { RoomSettings } from './shared/types.ts';
import {
  evaluateAndSaveDailyChallenge,
  getDailyChallengeInfo,
  type DailyRoundSubmission,
} from './server/dailyStore.ts';
import { RoomManager } from './server/roomManager.ts';

async function startServer() {
  const app = express();
  app.use(express.json());

  const roomManager = new RoomManager();

  app.get('/api/rooms/public', (_req, res) => {
    res.json({ rooms: roomManager.getPublicRooms() });
  });

  app.post('/api/rooms/quickplay', (_req, res) => {
    const found = roomManager.findQuickPlayRoom();
    if (found) {
      res.json({ action: 'join', code: found.code });
    } else {
      res.json({ action: 'create' });
    }
  });

  app.get('/api/daily', (_req, res) => {
    res.json(getDailyChallengeInfo());
  });

  app.post('/api/daily/check', (req, res) => {
    const body = req.body as { promptId?: string; word?: string };
    const prompt = body.promptId ? PROMPT_MAP.get(body.promptId) : undefined;
    if (!prompt || typeof body.word !== 'string') {
      res.status(400).json({ ok: false, reason: 'invalid' });
      return;
    }
    const lookup = buildPromptLookup(prompt);
    const matched = matchAnswer(body.word, lookup);
    if (!matched) {
      res.json({ ok: false, reason: 'invalid' });
      return;
    }
    res.json({ ok: true, canonical: matched.canonical });
  });

  app.post('/api/daily/submit', (req, res) => {
    const body = req.body as {
      nickname?: string;
      rounds?: DailyRoundSubmission[];
    };
    if (!Array.isArray(body.rounds)) {
      res.status(400).json({ error: 'Invalid submission payload' });
      return;
    }
    const result = evaluateAndSaveDailyChallenge(
      typeof body.nickname === 'string' ? body.nickname : 'Player',
      body.rounds
    );
    res.json(result);
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as {
          type?: string;
          nickname?: string;
          playerToken?: string;
          code?: string;
          settings?: Partial<RoomSettings>;
          targetPlayerId?: string;
          word?: string;
        };

        switch (msg.type) {
          case 'ping':
            if (ws.readyState === 1) {
              ws.send(JSON.stringify({ type: 'pong', now: Date.now() }));
            }
            break;
          case 'room:create':
            roomManager.handleCreateRoom(ws, {
              nickname: msg.nickname,
              playerToken: msg.playerToken,
              settings: msg.settings,
            });
            break;
          case 'room:join':
            roomManager.handleJoinRoom(ws, {
              code: msg.code,
              nickname: msg.nickname,
              playerToken: msg.playerToken,
            });
            break;
          case 'room:update_settings':
            if (msg.settings) {
              roomManager.handleUpdateSettings(ws, msg.settings);
            }
            break;
          case 'room:kick':
            if (msg.targetPlayerId) {
              roomManager.handleKickPlayer(ws, msg.targetPlayerId);
            }
            break;
          case 'room:start':
            roomManager.handleStartGame(ws);
            break;
          case 'round:submit':
            if (typeof msg.word === 'string') {
              roomManager.handleSubmitWord(ws, msg.word);
            }
            break;
          case 'room:next_round':
            roomManager.handleNextRound(ws);
            break;
          case 'room:play_again':
            roomManager.handlePlayAgain(ws);
            break;
          case 'room:leave':
            roomManager.handleLeaveRoom(ws);
            break;
          default:
            break;
        }
      } catch {
        // Ignore malformed JSON frames
      }
    });

    ws.on('close', () => {
      roomManager.detachSocket(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`OddSplit server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
