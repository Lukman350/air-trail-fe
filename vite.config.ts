import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import path from 'path';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Cesium loads its workers and textures at runtime, from CESIUM_BASE_URL
    viteStaticCopy({
      targets: [{ src: 'node_modules/@cesium/engine/Build/{Assets,ThirdParty,Workers}/**/*', dest: 'cesium', rename: { stripBase: 4 } }],
    }),
  ],
  define: {
    CESIUM_BASE_URL: JSON.stringify('/cesium/'),
  },
  build: {
    // Cesium is 3.9 MB and the map needs all of it at once, so splitting it would not help
    chunkSizeWarningLimit: 4_500,
    rolldownOptions: {
      output: {
        // Libraries stay cached when only the app changes. The first group that matches wins.
        codeSplitting: {
          groups: [
            { name: 'cesium', test: /[\\/]node_modules[\\/]@cesium[\\/]/ },
            { name: 'vendor', test: /[\\/]node_modules[\\/]/ },
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
