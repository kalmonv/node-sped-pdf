import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  splitting: false,
  minify: true,
  sourcemap: true,
  clean: true,
  dts: true, // gera dist/index.d.ts (tipos para TypeScript)
  platform: 'node',
  noExternal: ['fast-xml-parser', 'jsbarcode', 'pdf-lib', 'qrcode']
})
