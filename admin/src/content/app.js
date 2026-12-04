/* Identidade do app e textos comuns a todas as telas (docs/design-painel-administrativo.md). */
export const appContent = {
  // D9 da especificação: nome do app instalável e do cabeçalho.
  name: 'Painel Brilhant Clinic',
  // Marca na barra de topo (0.7 da spec do design): o nome da clínica e o que é o painel.
  brandName: 'Brilhant Clinic',
  brandSubtitle: 'Painel administrativo',
  skipLink: 'Pular para o conteúdo',
  close: 'Fechar',
  newTab: '(abre em nova aba)',
  roles: {
    OWNER: 'Proprietária',
    RECEPTION: 'Recepção',
  },
  connection: {
    offline:
      'Sem conexão. Confirmar, recusar e registrar ficam desativados até a conexão voltar.',
    restored: 'Conexão restabelecida.',
  },
  pageStates: {
    loadingSession: 'Verificando sua sessão',
    loadingPage: 'Carregando a tela',
    sessionUnavailable: 'Não foi possível verificar sua sessão.',
    retry: 'Tentar novamente',
    goToAgenda: 'Ir para a agenda',
    forbidden: {
      title: 'Você não tem acesso a esta página',
      text: 'Esta área é só da proprietária.',
    },
    notFound: {
      title: 'Página não encontrada',
      text: 'O endereço não existe ou mudou de lugar.',
    },
  },
  leaving: {
    failed: 'Não foi possível sair agora. Verifique a conexão e tente de novo.',
  },
  routeError: {
    title: 'Algo deu errado',
    text: 'Não foi possível abrir esta tela.',
    action: 'Recarregar',
  },
}
