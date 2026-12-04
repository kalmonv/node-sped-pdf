import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  outDir: 'dist/browser',
  format: ['esm'],
  splitting: false,
  minify: true,
  sourcemap: true,
  clean: true,
  dts: false,
  platform: 'browser',
  noExternal: ['fast-xml-parser', 'jsbarcode', 'pdf-lib', 'qrcode']
})
