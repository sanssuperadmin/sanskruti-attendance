import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'react-assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        entryFileNames: 'react-assets/main.js',
        chunkFileNames: 'react-assets/[name].js',
        assetFileNames: 'react-assets/[name][extname]',
      },
    },
  },
})
