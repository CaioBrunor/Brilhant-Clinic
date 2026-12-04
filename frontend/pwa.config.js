/*
 * Opções do vite-plugin-pwa (service worker gerado com Workbox).
 * Regras de cache: docs/decisoes-tecnicas.md, item 16, e
 * docs/seguranca-e-privacidade.md. Nada de /api entra em cache.
 *
 * Atenção: as funções de `runtimeCaching` são copiadas como texto para dentro
 * do service worker. Por isso precisam ser autossuficientes, sem usar nada
 * declarado fora delas.
 */
export const pwaOptions = {
  // A pessoa decide quando atualizar; o aviso fica no componente UpdateNotice.
  registerType: 'prompt',
  // O manifesto já existe em public/manifest.webmanifest e é ligado no index.html.
  manifest: false,
  workbox: {
    // JS, CSS, HTML, fontes e ícones do build. As imagens de public/images
    // têm regra própria abaixo e ficam fora do pré-cache, inclusive as fotos reais
    // (images/antes-e-depois, images/resultados, images/login e images/agendamento).
    globPatterns: ['**/*.{js,css,html,woff2,png,webp,webmanifest}'],
    globIgnores: ['images/**'],
    cleanupOutdatedCaches: true,
    // Uma versão nova só assume quando a pessoa aceita; no primeiro acesso não
    // há versão anterior, e o service worker já passa a controlar a página.
    clientsClaim: true,
    // O index.html é público e serve de casca (app shell) para as rotas do React.
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/api(\/|$)/],
    runtimeCaching: [
      {
        // A API devolve dados pessoais e usa cookie de sessão: nunca entra em cache.
        urlPattern: ({ url }) => url.pathname === '/api' || url.pathname.startsWith('/api/'),
        handler: 'NetworkOnly',
      },
      {
        // As fotos reais (casos de pacientes no "Sobre" e nas páginas de procedimento, e a
        // profissional no login e no agendamento) não entram no cache do service worker: as de
        // pacientes são dado de saúde, só chegam ao aparelho de quem abre a seção ou a página e
        // somem com o cache comum do navegador se a paciente revogar a autorização; as da
        // profissional seguem a mesma regra, para sair do ar quando ela pedir.
        urlPattern: ({ url, request }) =>
          request.destination === 'image' &&
          url.pathname.startsWith('/images/') &&
          !url.pathname.startsWith('/images/antes-e-depois/') &&
          !url.pathname.startsWith('/images/resultados/') &&
          !url.pathname.startsWith('/images/login/') &&
          !url.pathname.startsWith('/images/agendamento/'),
        handler: 'CacheFirst',
        options: {
          cacheName: 'imagens-publicas',
          expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 30 },
          cacheableResponse: { statuses: [200] },
        },
      },
    ],
  },
}
