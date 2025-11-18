import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// ✅ Correct Vite configuration
export default defineConfig({
  plugins: [react()],
  base: './', // 👈 ensures correct relative paths for models and assets
  server: {
    port: 5173, // optional, makes sure it runs on 5173
  },
})
