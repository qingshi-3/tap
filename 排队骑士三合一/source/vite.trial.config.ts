import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [viteSingleFile()],
  base: './',
  build: {
    outDir: 'output/trial',
    rollupOptions: { input: 'trial.html' },
    target: 'es2022',
  },
});
