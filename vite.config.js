import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [vue()],
  base: './',
  resolve: {
    alias: { '@': resolve(process.cwd(), 'src') }
  },
  server: {
    host: '0.0.0.0',
    port: 5176,
    strictPort: true,
    allowedHosts: ['terminal.local'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (request) => {
            request.setHeader('origin', 'http://127.0.0.1:5173')
          })
        }
      }
    }
  },
  build: { chunkSizeWarningLimit: 1400 }
})
