import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
export default defineConfig({
  define: { __FASSUNG__: JSON.stringify(version) },
  build: { rollupOptions: { input: { index: 'index.html', bruecke: 'bruecke.html' } } },
});
