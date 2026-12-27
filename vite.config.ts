import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  // Rutas relativas: funciona en GitHub Pages aunque esté en un subdirectorio
  base: './',
  // Versión de package.json (se cambia con `npm version`)
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    basicSsl(), // HTTPS en dev (el micrófono y la cámara requieren contexto seguro)
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Baby Monitor Local',
        short_name: 'Monitor',
        display: 'standalone',
        start_url: './',
        background_color: '#111111',
        theme_color: '#111111',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
    }),
  ],
});
