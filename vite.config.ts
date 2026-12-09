import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const ORT_WASM_FILES = [
  'ort-wasm-simd-threaded.jsep.mjs',
  'ort-wasm-simd-threaded.jsep.wasm',
  'ort-wasm-simd-threaded.mjs',
];

function copyOrtWasmPlugin(): Plugin {
  const ortDistDir = path.resolve(__dirname, 'node_modules/onnxruntime-web/dist');
  let outDir = path.resolve(__dirname, 'dist');

  const serveOrtMiddleware = (
    req: { url?: string },
    res: { setHeader: (k: string, v: string) => void; end: (b: Buffer) => void },
    next: () => void
  ) => {
    const cleanUrl = (req.url ?? '').split('?')[0];
    const idx = cleanUrl.lastIndexOf('/ort/');
    if (idx === -1) {
      next();
      return;
    }
    const fileName = path.basename(cleanUrl.slice(idx + 5));
    if (!ORT_WASM_FILES.includes(fileName)) {
      next();
      return;
    }
    const filePath = path.join(ortDistDir, fileName);
    if (!fs.existsSync(filePath)) {
      next();
      return;
    }
    res.setHeader(
      'Content-Type',
      fileName.endsWith('.wasm') ? 'application/wasm' : 'text/javascript; charset=utf-8'
    );
    res.end(fs.readFileSync(filePath));
  };

  return {
    name: 'copy-ort-wasm',
    configResolved(config) {
      if (config.command === 'build' && !config.build.outDir.includes('dummy-non-existing')) {
        outDir = path.resolve(config.root, config.build.outDir);
      } else {
        outDir = '';
      }
    },
    configureServer(server) {
      server.middlewares.use(serveOrtMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveOrtMiddleware);
    },
    closeBundle() {
      if (!outDir) return;
      const targetDir = path.join(outDir, 'ort');
      fs.mkdirSync(targetDir, { recursive: true });
      for (const fileName of ORT_WASM_FILES) {
        const src = path.join(ortDistDir, fileName);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(targetDir, fileName));
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), copyOrtWasmPlugin()],
  optimizeDeps: {
    // onnxruntime-web loads wasm assets dynamically; exclude from pre-bundling
    exclude: ['onnxruntime-web'],
  },
  build: {
    target: 'es2022',
  },
});
