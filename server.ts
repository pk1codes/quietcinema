import http from 'http';
import { createServer as createViteServer } from 'vite';
import { createApp } from './src/app.ts';

const port = Number(process.env.PORT) || 3000;
const app = createApp();

const httpServer = http.createServer(app);

if (process.env.NODE_ENV !== 'production') {
  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      ws: { server: httpServer },
    },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`QuietCinema listening on http://0.0.0.0:${port}`);
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});
