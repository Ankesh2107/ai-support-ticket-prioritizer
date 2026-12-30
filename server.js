import express from 'express';
import { fileURLToPath } from 'node:url';
import { InputError, processTicket } from './src/core.js';

const root = path => fileURLToPath(new URL(path, import.meta.url));

export function createApp(options = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  // Only the files the page needs. Serving the whole folder would expose .env.
  app.get('/', (_req, res) => res.sendFile(root('index.html')));
  for (const file of ['app.js', 'style.css', 'src/core.js']) app.get(`/${file}`, (_req, res) => res.sendFile(root(file)));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.post('/process', async (req, res, next) => {
    try { res.json(await processTicket(req.body?.message, options)); } catch (error) { next(error); }
  });
  app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use((error, _req, res, _next) => {
    if (error instanceof InputError) return res.status(400).json({ error: error.message });
    if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: 'The request could not be read.' });
    console.error(error);
    res.status(500).json({ error: 'Something went wrong on our side.' });
  });
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  createApp({
    apiKey: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL || undefined,
    onError: error => console.error('AI unavailable, template used:', error.message),
  }).listen(port, () => console.log(`Ticket prioritizer: http://localhost:${port}${process.env.GROQ_API_KEY ? '' : '  (no GROQ_API_KEY, using templates)'}`));
}
