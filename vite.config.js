import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Dev-server-only middleware (`apply: 'serve'`) that mounts Vercel serverless
 * function `/api/understand.js` locally on `http://localhost:5173/api/understand`.
 *
 * - Reads server-side env vars (GEMINI_API_KEY, GEMINI_MODEL) from `.env.local`
 *   into Node's `process.env` — NEVER prefixed with VITE_ and NEVER bundled into dist/.
 * - On Vercel production / `vercel dev`, Vercel mounts `api/understand.js` natively.
 */
function localApiPlugin() {
  return {
    name: 'classrescue-local-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '');
      if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
        process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
      }
      if (env.GEMINI_MODEL && !process.env.GEMINI_MODEL) {
        process.env.GEMINI_MODEL = env.GEMINI_MODEL;
      }

      server.middlewares.use('/api/understand', async (req, res) => {
        try {
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(chunk);
          }
          const rawBody = Buffer.concat(chunks).toString('utf8');
          if (rawBody) {
            try {
              req.body = JSON.parse(rawBody);
            } catch {
              req.body = rawBody;
            }
          } else {
            req.body = {};
          }

          const wrappedRes = {
            setHeader: (k, v) => res.setHeader(k, v),
            status: (code) => {
              res.statusCode = code;
              return wrappedRes;
            },
            json: (payload) => {
              if (!res.getHeader('Content-Type')) {
                res.setHeader('Content-Type', 'application/json');
              }
              res.end(JSON.stringify(payload));
              return wrappedRes;
            },
            end: (data) => {
              res.end(data);
              return wrappedRes;
            },
          };

          const { default: handler } = await import('./api/understand.js');
          await handler(req, wrappedRes);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: false,
              code: 'LOCAL_API_ERROR',
              error: err?.message || 'Failed to execute local /api/understand handler.',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiPlugin()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
