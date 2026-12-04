import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/*
 * O painel chama a API em /api/admin, na mesma origem dele (sem CORS). O proxy encaminha só
 * /api/admin e /api/health. Sem `changeOrigin`, o cabeçalho Origin do navegador chega intacto:
 * a API só aceita escrita cujo Origin seja o do painel (ADMIN_ORIGIN).
 */
const apiProxy = {
  '^/api/(admin|health)([/?]|$)': { target: 'http://localhost:3000' },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Porta fixa: ADMIN_ORIGIN (http://localhost:5174) precisa bater com a origem da página.
    port: 5174,
    strictPort: true,
    proxy: apiProxy,
    // Permite abrir o painel pelo túnel do ngrok (o Vite bloqueia hosts desconhecidos).
    allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.app', '.ngrok.io'],
  },
  preview: { port: 5174, strictPort: true, proxy: apiProxy },
  test: {
    // Testes de lógica rodam em Node. Testes de componente declaram
    // `// @vitest-environment jsdom` na primeira linha do arquivo.
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}'],
    // Os testes de rota carregam as telas (import dinâmico) num `beforeAll`: com 100 arquivos em paralelo
    // isso passa dos 10 s padrão em máquina ocupada.
    hookTimeout: 30_000,
    // Reinicia o que é global do documento (o título da aba) entre os testes.
    setupFiles: ['src/test/setup.js'],
  },
})
