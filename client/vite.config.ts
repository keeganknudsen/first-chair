import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Forward /api to the Express server, so the browser sees one origin
    // (localhost:5173) and sends the SameSite=Lax session cookie.
    // Production does the same with the rewrite in vercel.json.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
