import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Says which commit is live, so the admin panel can tell when a publish has arrived. */
const version = (): Plugin => ({
  name: 'version',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ commit: process.env.COMMIT_REF ?? null }) })
  },
})

/** Runs the two Netlify functions under `npm run dev`. */
const functions = (): Plugin => ({
  name: 'functions',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/admin/')) return next()
      const file = req.url === '/api/admin/login' ? 'admin-login' : 'admin'
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      const { default: handler } = await server.ssrLoadModule(`/netlify/functions/${file}.ts`)
      const out: Response = await handler(
        new Request(`http://${req.headers.host}${req.url}`, {
          method: req.method,
          headers: Object.entries(req.headers).map(([k, v]) => [k, String(v)] as [string, string]),
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
      )
      res.writeHead(out.status, Object.fromEntries(out.headers))
      res.end(await out.text())
    })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), version(), functions()],
  optimizeDeps: { exclude: ['@jsquash/webp'] },
  worker: { format: 'es' },
  build: { rolldownOptions: { input: { main: 'index.html', admin: 'admin/index.html' } } },
})
