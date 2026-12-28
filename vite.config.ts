import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const buildVersion = new Date().toISOString()

// Embed this build's version in the app and publish the server's current version.
export default defineConfig({
  define: {
    __ECO_CONNECT_VERSION__: JSON.stringify(buildVersion),
  },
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
