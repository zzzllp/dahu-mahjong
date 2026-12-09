import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  optimizeDeps: {
    // onnxruntime-web loads wasm assets dynamically; exclude from pre-bundling
    exclude: ['onnxruntime-web'],
  },
  build: {
    target: 'es2022',
  },
});
