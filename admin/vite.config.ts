import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Vouchify Admin: the founder's separate site. Locally it runs on port 5175 and uses the API on port 4000.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    port: 5175,
    proxy: { '/api': process.env.API_PROXY ?? 'http://localhost:4000' },
  },
})
