import 'dotenv/config';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createWeatherRouter } from './weatherRouter.js';

const isDev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.PORT || 5173);

export async function createApp() {
  const app = express();

  app.use('/api/weather', createWeatherRouter({ apiKey: () => process.env.VC_API_KEY }));

  if (isDev) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
    if (!existsSync(distDir)) {
      throw new Error('dist/ not found. Run `npm run build` first.');
    }
    app.use(express.static(distDir));
    app.use((_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createApp().then((app) => {
    app.listen(port, () => {
      console.log(`Weather app listening on http://localhost:${port}`);
    });
  });
}
