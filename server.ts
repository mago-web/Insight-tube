import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { analyzeYoutubeTranscript } from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const { transcript_text, video_url_or_title } = req.body ?? {};

      if (typeof transcript_text !== 'string' || transcript_text.trim().length < 80) {
        res.status(400).json({
          error:
            'Cole uma transcrição com pelo menos 80 caracteres para gerar os 10 pontos-chave e ideias de conteúdo.',
        });
        return;
      }

      if (transcript_text.length > 180000) {
        res.status(400).json({
          error: 'A transcrição excede o limite de 180.000 caracteres por análise.',
        });
        return;
      }

      const result = await analyzeYoutubeTranscript(
        transcript_text,
        typeof video_url_or_title === 'string' ? video_url_or_title : undefined,
      );

      res.json(result);
    } catch (error) {
      console.error('Erro ao analisar transcrição:', error);
      const message = error instanceof Error ? error.message : String(error);

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'Chave da API Gemini inválida ou sem permissão. Verifique a variável GEMINI_API_KEY em Settings > Secrets.',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error:
            'Limite de requisições atingido no momento. Aguarde alguns segundos e tente novamente.',
        });
        return;
      }

      res.status(500).json({
        error:
          'Não foi possível processar a transcrição agora. Verifique o texto enviado e tente novamente.',
      });
    }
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
