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
    rollupOptions: {
      output: {
        // Cesium is most of the bundle; on its own it stays cached when only the app changes
        manualChunks: (id) => (id.includes('/node_modules/@cesium/') ? 'cesium' : undefined),
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
