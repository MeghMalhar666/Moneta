import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { createGroqMiddleware } from './server/groqMiddleware';

function groqServerPlugin(): Plugin {
  const getConfig = (mode: string) => {
    const env = loadEnv(mode, process.cwd(), '');
    return {
      apiKey: env.GROQ_API_KEY || process.env.GROQ_API_KEY,
      whisperModel: env.GROQ_WHISPER_MODEL || 'whisper-large-v3-turbo',
      chatModel: env.GROQ_CHAT_MODEL || 'openai/gpt-oss-20b',
    };
  };

  return {
    name: 'moneta-groq-api',
    configureServer(server) {
      server.middlewares.use(createGroqMiddleware(() => getConfig(server.config.mode)));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createGroqMiddleware(() => getConfig('production')));
    },
  };
}

export default defineConfig({
  plugins: [
    groqServerPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'Moneta',
        short_name: 'Moneta',
        description: 'Voice-first memory companion',
        start_url: '/',
        display: 'standalone',
        background_color: '#F5F0E6',
        theme_color: '#9A3B26',
        icons: [
          {
            src: '/icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
        shortcuts: [
          {
            name: 'New note',
            short_name: 'New note',
            description: 'Capture a new spoken note',
            url: '/',
            icons: [{ src: '/icons/icon-192.svg', sizes: '192x192', type: 'image/svg+xml' }],
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testSetup.ts'],
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
