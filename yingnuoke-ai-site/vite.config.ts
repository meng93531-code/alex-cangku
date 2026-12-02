import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 后端地址（本地开发时由 Vite 代理 /api 与 /static 到后端，避免跨域）
const BACKEND = process.env.VITE_BACKEND_URL ?? 'http://127.0.0.1:3001'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
      '/static': { target: BACKEND, changeOrigin: true },
      '/outputs': { target: BACKEND, changeOrigin: true },
    },
  },
})
