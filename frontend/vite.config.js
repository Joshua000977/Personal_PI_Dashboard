import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Send /api requests to the FastAPI backend, so phone and laptop
// only need the address of the frontend.
const proxy = {
  '/api': 'http://127.0.0.1:8000',
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy,
  },
  preview: {
    proxy,
    // Allows <your-pi>.<your-tailnet>.ts.net
    allowedHosts: ['.ts.net'],
  },
})
