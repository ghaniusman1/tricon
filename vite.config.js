import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Forwards /api/* to the .NET API (Kestrel).
      // Always run the backend on http://localhost:5136 (dotnet run, "http" profile).
      // Do NOT use IIS Express (9418) — the proxy targets 5136.
      '/api': {
        target: 'https://localhost:44353',
        changeOrigin: true,
        secure: false,
      },
    },
    watch: { ignored: ['**/.vs/**'] },
  },
})
