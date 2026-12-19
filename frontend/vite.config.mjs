import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
export default defineConfig(({ mode }) => ({
  define:
    mode === 'widget' || mode === 'dock'
      ? { 'process.env.NODE_ENV': JSON.stringify('production') }
      : {},
  server: { strictPort: true, proxy: { '/api': 'http://127.0.0.1:8787' } },
  plugins: [
    vue({
      features: { customElement: mode !== 'dock' ? /\.ce\.vue$/ : false },
      template: {
        compilerOptions: { isCustomElement: (t) => ['visitor-stats', 'pulse-preview'].includes(t) },
      },
    }),
  ],
  build:
    mode === 'dock'
      ? {
          emptyOutDir: false,
          lib: {
            entry: 'dock.js',
            name: 'PulseDock',
            formats: ['iife'],
            cssFileName: 'dock',
            fileName: () => 'dock.js',
          },
        }
      : mode === 'widget'
        ? {
            emptyOutDir: false,
            lib: {
              entry: 'widget.js',
              name: 'VisitorStats',
              formats: ['iife'],
              fileName: () => 'visitor.js',
            },
          }
        : {},
}));
