import { defineConfig } from 'vite';
import { readFileSync } from 'fs';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
// base relativa: o build funciona em qualquer pasta (página publicada, servidor local, itch.io etc.)
export default defineConfig({ define: { __VERSION__: JSON.stringify(pkg.version) }, base: './', build: { target: 'es2020', assetsInlineLimit: 0 } });
