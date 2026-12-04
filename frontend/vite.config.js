import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { pwaOptions } from './pwa.config.js'

/*
 * A API roda em outra porta, mas o navegador a chama em /api, na mesma origem do site
 * (sem CORS). Sem `changeOrigin`, o cabeçalho Origin do navegador chega intacto: a API só
 * aceita POST cujo Origin seja o do site (APP_ORIGIN).
 *
 * O site não alcança o painel: /api/admin fica de fora (a chave é uma expressão regular).
 * No desenvolvimento, os cookies não separam portas; o painel tem o próprio proxy.
 */
const apiProxy = {
  '^/api/(?!admin([/?]|$))': { target: 'http://localhost:3000' },
}

// https://vite.dev/config/
export default defineConfig({
  // O service worker só é gerado no build; em `npm run dev` ele não é registrado.
  plugins: [react(), VitePWA(pwaOptions)],
  // `allowedHosts`: permite abrir o site pelo túnel do ngrok (o Vite bloqueia hosts desconhecidos).
  server: {
    proxy: apiProxy,
    allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.app', '.ngrok.io'],
  },
  preview: { proxy: apiProxy },
  test: {
    // Testes de lógica rodam em Node. Testes de componente declaram
    // `// @vitest-environment jsdom` na primeira linha do arquivo.
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}', 'pwa.config.test.js'],
  },
})
