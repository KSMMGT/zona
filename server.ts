import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/analyze', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
    }

    const { question, contextSummary, activeModule } = req.body as {
      question?: string;
      contextSummary?: string;
      activeModule?: string;
    };

    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Pertanyaan analisis wajib diisi.' });
    }

    const prompt = [
      `Modul aktif: ${activeModule || 'INTEGRASI MGT'}`,
      'Ringkasan data aktual dari Google Sheets:',
      contextSummary ? contextSummary.slice(0, 18000) : '(Belum ada ringkasan data terlampir)',
      '',
      `Pertanyaan / Permintaan Analisis Pengguna:\n${question.trim()}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.HIGH,
        },
        systemInstruction:
          'Anda adalah konsultan operasional kemitraan peternakan ayam broiler senior untuk Unit Magetan (INTEGRASI MGT). Berikan analisis yang tajam, terstruktur, berbasis angka aktual dari data Google Sheets yang diberikan, dan rekomendasi tindakan konkret bagi TS/PH dalam Bahasa Indonesia yang ringkas, lugas, dan profesional. Jangan mengarang angka yang tidak ada di data.',
      },
    });

    return res.json({
      answer: response.text ?? 'Tidak ada jawaban yang dihasilkan.',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Analyze API error:', message);
    return res.status(500).json({
      error: `Gagal memproses analisis mendalam: ${message}`,
    });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`INTEGRASI MGT server running on http://0.0.0.0:${port}`);
  });
}

startServer();
