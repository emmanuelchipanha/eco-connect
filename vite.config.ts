import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const buildVersion = new Date().toISOString()

// Publishes a unique version marker with every Vercel build.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'eco-connect-build-version',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ version: buildVersion }),
        })
      },
    },
  ],
})
