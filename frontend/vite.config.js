import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Íconos en un solo archivo (en vez de decenas de archivos diminutos)
        manualChunks(id) {
          if (id.includes('node_modules/lucide-react')) return 'icons'
        },
      },
    },
  },
})
