import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import type { ApiRequest, ApiResponse } from './server/http.ts';
import healthHandler from './api/health.ts';
import realtimeAuthHandler from './api/realtime/auth.ts';
import publicRoomsHandler from './api/rooms/public.ts';
import quickplayHandler from './api/rooms/quickplay.ts';
import roomActionHandler from './api/rooms/[action].ts';
import dailyHandler from './api/daily.ts';
import dailyCheckHandler from './api/daily/check.ts';
import dailySubmitHandler from './api/daily/submit.ts';

function adaptHandler(
  fn: (req: ApiRequest, res: ApiResponse) => Promise<void>
): express.RequestHandler {
  return (req, res, next) => {
    void fn(req as unknown as ApiRequest, res as unknown as ApiResponse).catch(next);
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  app.get('/healthz', adaptHandler(healthHandler));
  app.all('/api/health', adaptHandler(healthHandler));
  app.all('/api/realtime/auth', adaptHandler(realtimeAuthHandler));

  // Register static room routes before dynamic :action route
  app.all('/api/rooms/public', adaptHandler(publicRoomsHandler));
  app.all('/api/rooms/quickplay', adaptHandler(quickplayHandler));
  app.all('/api/rooms/:action', adaptHandler(roomActionHandler));

  app.all('/api/daily', adaptHandler(dailyHandler));
  app.all('/api/daily/check', adaptHandler(dailyCheckHandler));
  app.all('/api/daily/submit', adaptHandler(dailySubmitHandler));

  // Never let unknown /api/* requests fall through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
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
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(indexHtml);
      });
    } else {
      app.get('/', (_req, res) => {
        res.json({ ok: true, service: 'oddsplit-serverless-dev' });
      });
    }
  }

  const server = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`OddSplit local server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
