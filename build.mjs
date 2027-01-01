/**
 * Flat-layout build helper.
 *
 * The project files live in ONE flat folder (no src/ subfolder) so that
 * uploading to GitHub is a single Ctrl+A select-all. This script:
 *   1. Creates a temporary standard Vite layout (src/, public/) from the
 *      flat files — WITHOUT changing any file contents except import paths,
 *      which are already flat ("./App.jsx" style) and work in both layouts.
 *   2. Runs `vite build` via the Vite Node API.
 *   3. Cleans up the temporary folders.
 *
 * Usage: node build.mjs     (also wired as `npm run build:flat`)
 */
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const root = process.cwd();
const tmpSrc = join(root, 'src');
const tmpPublic = join(root, 'public');
const created = [];

function ensureDir(d) { if (!existsSync(d)) { mkdirSync(d, { recursive: true }); created.push(d); } }

try {
  ensureDir(tmpSrc);
  ensureDir(tmpPublic);
  const srcFiles = [
    'App.jsx','main.jsx','index.css',
    'Sidebar.jsx','BudgetBar.jsx','AgentPills.jsx','ChatMessage.jsx','ErrorBoundary.jsx','FileUploader.jsx','Toast.jsx',
    'SettingsModal.jsx','GuideModal.jsx','Onboarding.jsx','BudgetExhaustedModal.jsx',
    'providers.js','budget.js','crypto.js','db.js',
    'useAgents.js','useChat.js','useLocalStorage.js','intent.js',
  ];
  for (const f of srcFiles) {
    const from = join(root, f);
    if (existsSync(from)) cpSync(from, join(tmpSrc, f));
  }
  for (const f of ['favicon.svg','manifest.webmanifest','robots.txt']) {
    const from = join(root, f);
    if (existsSync(from)) cpSync(from, join(tmpPublic, f));
  }
  // postcss + tailwind configs must be at root for Vite/PostCSS to find them — they already are.
  execSync('npx vite build', { stdio: 'inherit', cwd: root });
} finally {
  for (const d of created) rmSync(d, { recursive: true, force: true });
}
console.log('Flat build done. Output in dist/');
