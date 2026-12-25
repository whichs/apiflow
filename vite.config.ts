import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const i18nRuntime = fileURLToPath(new URL('./src/i18n/jsx-runtime.ts', import.meta.url));
const reactJsxRuntime = fileURLToPath(new URL('./node_modules/react/jsx-runtime.js', import.meta.url));
const reactJsxDevRuntime = fileURLToPath(new URL('./node_modules/react/jsx-dev-runtime.js', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: 'react-jsx-runtime-original', replacement: reactJsxRuntime },
      { find: 'react-jsx-dev-runtime-original', replacement: reactJsxDevRuntime },
      { find: /^react\/jsx-runtime$/, replacement: i18nRuntime },
      { find: /^react\/jsx-dev-runtime$/, replacement: i18nRuntime },
    ],
  },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
