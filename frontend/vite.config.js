import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In dev, /api goes to the backend on port 3001 (override with BACKEND_URL).
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: { '/api': process.env.BACKEND_URL || 'http://localhost:3001' },
  },
})
