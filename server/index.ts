import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { OUTPUTS_DIR, UPLOADS_DIR } from './db.js';
import { attachOptionalUser, authRouter } from './routes/auth.js';
import { uploadRouter } from './routes/upload.js';
import { tasksRouter } from './routes/tasks.js';
import { assetsRouter } from './routes/assets.js';
import { settingsRouter } from './routes/settings.js';
import { accountRouter } from './routes/account.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(attachOptionalUser);

// Static files for uploaded references & generated outputs
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/outputs', express.static(OUTPUTS_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ecom-studio', time: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api', uploadRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api', assetsRouter);
app.use('/api', settingsRouter);
app.use('/api', accountRouter);

// Serve production frontend build if present
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/outputs')) {
      return next();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`[ecom-studio] API server running at http://${HOST}:${PORT}`);
});
