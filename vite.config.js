import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// base: './' keeps asset URLs relative, so the same build works on Vercel,
// Netlify, Cloudflare Pages, or under a subpath on an existing site.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    host: true, // so phones on the same WiFi can reach the dev server
    proxy: {
      '/socket.io': { target: 'http://localhost:3001', ws: true },
    },
  },
})
