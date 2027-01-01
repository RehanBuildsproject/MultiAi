import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Works in BOTH layouts:
//  - Standard: files inside src/  (index.html script src="/src/main.jsx")
//  - Flat:     all files in root   (build.mjs creates temp src/ + public/)
// GitHub Pages serves project sites from /<repo-name>/ — CI sets
// VITE_BASE=/<repo-name>/ so assets resolve correctly there.
const base = process.env.VITE_BASE || './';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'spa-fallback-and-version',
      closeBundle() {
        const outDir = join(process.cwd(), 'dist');
        const indexPath = join(outDir, 'index.html');
        if (existsSync(indexPath)) {
          try { copyFileSync(indexPath, join(outDir, '404.html')); } catch { /* non-fatal */ }
          try {
            const html = readFileSync(indexPath, 'utf8');
            const version = `<!-- MultiAi build ${new Date().toISOString()} -->`;
            if (!html.includes('MultiAi build')) writeFileSync(indexPath, html.replace('</head>', `${version}\n</head>`));
          } catch { /* non-fatal */ }
        }
      },
    },
  ],
  base,
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
        },
      },
    },
  },
  server: {
    host: true,
  },
});
