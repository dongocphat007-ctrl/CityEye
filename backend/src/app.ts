import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthRouter } from './routes/auth.js';
import { createMetaRouter } from './routes/meta.js';
import { createReportsRouter } from './routes/reports.js';
import { createNotificationsRouter } from './routes/notifications.js';
import { createAnalyticsRouter } from './routes/analytics.js';
import { createAdminRouter } from './routes/admin.js';
import { createChatbotRouter } from './routes/chatbot.js';
import { createTelegramRouter } from './routes/telegram.js';

export function createApp(db: DatabaseSync) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'CityEye API' });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/meta', createMetaRouter(db));
  app.use('/api/reports', createReportsRouter(db));
  app.use('/api/notifications', createNotificationsRouter(db));
  app.use('/api/analytics', createAnalyticsRouter(db));
  app.use('/api/admin', createAdminRouter(db));
  app.use('/api/chatbot', createChatbotRouter(db));
  app.use('/api/telegram', createTelegramRouter(db));

  // Serve built frontend in production if present
  const frontendDist = path.resolve(process.cwd(), '..', 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Lỗi hệ thống không xác định.';
    res.status(500).json({ error: message });
  });

  return app;
}
