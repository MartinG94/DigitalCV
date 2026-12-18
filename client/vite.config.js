import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ isSsrBuild }) => ({
  root,
  // Solo material público. El directorio histórico public/cv queda fuera del build.
  publicDir: isSsrBuild ? false : 'static',
  plugins: [react()],
  ssr: { noExternal: ['react-icons', 'lucide-react'] },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  },
  build: isSsrBuild ? {
    outDir: '../server/dist',
    emptyOutDir: true,
    rolldownOptions: { output: { entryFileNames: 'portfolio.mjs' } }
  } : {
    outDir: 'dist',
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // El núcleo y el renderizador se almacenan en caché independientemente de la escena.
          groups: [
            { name: 'three-core', test: /three[\\/]build[\\/]three\.core\.js/ },
            { name: 'three-webgl', test: /three[\\/]build[\\/]three\.module\.js/ }
          ]
        }
      }
    }
  }
}));
