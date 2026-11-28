import { defineConfig } from 'vite';
// base relativa: o build funciona em qualquer pasta (página publicada, servidor local, itch.io etc.)
export default defineConfig({ base: './', build: { target: 'es2020', assetsInlineLimit: 0 } });
