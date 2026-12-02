import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { sanitizeAiErrorMessage } from './server/gemini.ts';
import { runCareerAgentChat } from './server/services/agent.ts';
import {
  runBootstrapPlanModule,
  runDiscoverModule,
  runIdentityModule,
  runJdTailorModule,
  runJobsSearchModule,
  runLearnPlanModule,
  runMockInterviewModule,
  runOpportunitiesModule,
  runProjectSpecModule,
  runProjectWriteUpModule,
  runRoadmapModule,
  runRoadmapReplanModule,
  runSkillExplainModule,
  runSkillFlashcardsModule,
  runSkillQuizModule,
  runSkillStudyPackModule,
} from './server/services/modules.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

function sendApiError(res: Response, error: unknown) {
  const errObj = error as { status?: number; message?: string };
  const rawMessage = errObj?.message || '';
  const status =
    typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
      ? errObj.status
      : rawMessage.includes('GEMINI_API_KEY')
        ? 503
        : 500;
  res.status(status).json({ error: sanitizeAiErrorMessage(error) });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/modules/discover', async (req: Request, res: Response) => {
  try {
    const data = await runDiscoverModule(req.body);
    res.json(data);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/modules/roadmap', async (req: Request, res: Response) => {
  try {
    const { mode } = req.body as { mode?: string };
    if (mode === 'bootstrap') {
      const data = await runBootstrapPlanModule(req.body);
      res.json(data);
      return;
    }
    if (mode === 'replan') {
      const data = await runRoadmapReplanModule(req.body);
      res.json(data);
      return;
    }
    const data = await runRoadmapModule(req.body);
    res.json(data);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/modules/learn', async (req: Request, res: Response) => {
  try {
    const { mode } = req.body as { mode?: string };
    if (mode === 'quiz') {
      const data = await runSkillQuizModule(req.body);
      res.json(data);
      return;
    }
    if (mode === 'study_pack') {
      const data = await runSkillStudyPackModule(req.body);
      res.json(data);
      return;
    }
    if (mode === 'explain') {
      const data = await runSkillExplainModule(req.body);
      res.json(data);
      return;
    }
    if (mode === 'flashcards') {
      const data = await runSkillFlashcardsModule(req.body);
      res.json(data);
      return;
    }
    const data = await runLearnPlanModule(req.body);
    res.json(data);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/modules/build', async (req: Request, res: Response) => {
  try {
    const { mode } = req.body as { mode?: string };
    if (mode === 'writeup') {
      const data = await runProjectWriteUpModule(req.body);
      res.json(data);
      return;
    }
    const data = await runProjectSpecModule(req.body);
    res.json(data);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/modules/opportunities', async (req: Request, res: Response) => {
  try {
    const data = await runOpportunitiesModule(req.body);
    res.json(data);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/modules/identity', async (req: Request, res: Response) => {
  try {
    const data = await runIdentityModule(req.body);
    res.json(data);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/modules/jobs', async (req: Request, res: Response) => {
  try {
    const { mode } = req.body as { mode?: string };
    if (mode === 'jd_tailor') {
      const data = await runJdTailorModule(req.body);
      res.json(data);
      return;
    }
    if (mode === 'mock_interview') {
      const data = await runMockInterviewModule(req.body);
      res.json(data);
      return;
    }
    const data = await runJobsSearchModule(req.body);
    res.json(data);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/agent/chat', async (req: Request, res: Response) => {
  try {
    const data = await runCareerAgentChat(req.body);
    res.json(data);
  } catch (err) {
    sendApiError(res, err);
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerOS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
