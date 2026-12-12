import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // Read ADMIN_TOKEN from the repo-root .env. It stays in the dev proxy and is never bundled into the browser code.
  const env = loadEnv(mode, '..', '')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      port: 4318,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:4317',
          headers: env.ADMIN_TOKEN ? { Authorization: `Bearer ${env.ADMIN_TOKEN}` } : {},
        },
      },
    },
  }
})
