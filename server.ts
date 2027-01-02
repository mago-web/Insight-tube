import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { isAiWebhookConfigured } from './server/aiWebhook.ts';
import {
  handleAnalyzeTranscript,
  handleDbStatus,
  handleDeleteAnalysis,
  handleGetCurrentUser,
  handleListAnalyses,
  handleRefreshSession,
  handleSignIn,
  handleSignOut,
  handleSignUp,
  handleUpdateAnalysisSteps,
} from './server/handlers.ts';
import { getSupabaseConfigDiagnostics } from './server/supabaseConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiWebhookConfigured: isAiWebhookConfigured(),
      ...getSupabaseConfigDiagnostics(),
    });
  });

  app.post('/api/auth/signup', async (req, res) => {
    const result = await handleSignUp(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/auth/login', async (req, res) => {
    const result = await handleSignIn(req.body);
    res.status(result.status).json(result.body);
  });

  app.get('/api/auth/me', async (req, res) => {
    const result = await handleGetCurrentUser(req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  app.post('/api/auth/refresh', async (req, res) => {
    const result = await handleRefreshSession(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/auth/logout', async (req, res) => {
    const result = await handleSignOut(req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  app.get('/api/db/status', async (req, res) => {
    const result = await handleDbStatus(req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  app.get('/api/analyses', async (req, res) => {
    const result = await handleListAnalyses(req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  app.patch('/api/analyses/:id', async (req, res) => {
    const result = await handleUpdateAnalysisSteps(
      req.params.id,
      req.body,
      req.headers.authorization,
    );
    res.status(result.status).json(result.body);
  });

  app.delete('/api/analyses/:id', async (req, res) => {
    const result = await handleDeleteAnalysis(req.params.id, req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  app.post('/api/analyze', async (req, res) => {
    const result = await handleAnalyzeTranscript(req.body, req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build não encontrado.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`InsightTube servidor ativo na porta ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});
