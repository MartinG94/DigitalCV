import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
// Solo se anuncian las versiones livianas que se publican con la aplicación.
const videoPreviews = readdirSync(new URL('./static/previews/', import.meta.url))
  .filter(file => file.endsWith('-preview.mp4'))
  .map(file => ['/previews/' + file.replace(/-preview\.mp4$/, '.mp4'), '/previews/' + file]);

export default defineConfig(({ isSsrBuild }) => ({
  root,
  define: { 'import.meta.env.VIDEO_PREVIEWS': JSON.stringify(videoPreviews) },
  // Solo material público. El directorio histórico public/cv queda fuera del build.
  publicDir: isSsrBuild ? false : 'static',
  plugins: [react()],
  ssr: { noExternal: ['react-icons', 'lucide-react'] },
  server: {
    port: 5173,
    proxy: {
      '/sitemap.xml': 'http://localhost:3000',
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
