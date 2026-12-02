import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The dev API reads the Google client ID and follows-store settings from process.env, like Vercel's functions do; copy it
// over from .env.local so `npm run dev` only needs it set once.
for (const [k, v] of Object.entries(loadEnv(process.env.NODE_ENV === 'production' ? 'production' : 'development', process.cwd(), ['VITE_GOOGLE_', 'GOOGLE_', 'KV_', 'UPSTASH_']))) {
  process.env[k] ??= v;
}

// In dev, serve /api/* from the same handler files Vercel deploys, so `npm run dev` matches production.
function devApi() {
  return {
    name: 'pit-box-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const match = req.url?.match(/^\/api\/([a-z-]+)(?:\?|$)/);
        if (!match) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${match[1]}.js`);
          await mod.default(req, res);
        } catch (err) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'not_found', message: String(err.message ?? err) }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), devApi()],
  test: {
    include: ['tests/unit/**/*.test.js'],
  },
});
