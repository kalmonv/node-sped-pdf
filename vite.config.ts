import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: 'public',
  build: {
    outDir: 'dist/vite',
    lib: {
      entry: './src/index.ts',
      name: 'index',
      fileName: () => 'index.js',
      formats: ['es']
    },
  },
  define: {
    global: 'window',
  },
  optimizeDeps: {
    include: [],
  },
});
