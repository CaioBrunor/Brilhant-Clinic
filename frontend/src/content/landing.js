/*
 * Textos de venda da landing page.
 *
 * PROVISÓRIOS: precisam de revisão da clínica (e, por serem publicidade em
 * saúde, de conferência com o Código de Ética Odontológica e as normas do CFO)
 * antes da publicação. Sem preço, prazo, garantia, resultado ou depoimento.
 * Os dados de contato ficam em clinic.js; não repetir aqui.
 * O resumo e o passo a passo da página de cada procedimento ficam em procedureDetails.js; os
 * textos fixos dessa página (link de voltar, nome da lista do passo a passo e aviso de
 * procedimento não encontrado) ficam em procedurePageCopy, abaixo.
 */

export const aboutCopy = {
  eyebrow: 'Sobre a clínica',
  title: 'Sorriso e rosto, pensados juntos',
  // Desde 2026-11-19 o comparador mostra um caso real, com autorização escrita da paciente.
  // Desde 2026-12-14 (decisão do usuário) as duas linhas de instrução e aviso saíram de baixo da
  // foto: fica o selo curto, e a frase completa do aviso é lida pelo leitor de tela, ligada ao slider.
  seal: 'Caso real, autorizado',
  comparison: {
    beforeLabel: 'Antes',
    afterLabel: 'Depois',
    beforeAction: 'Ver o antes',
    afterAction: 'Ver o depois',
    slider: 'Divisor entre as fotos de antes e depois',
    description: 'Antes e depois de um caso real, com autorização da paciente. O resultado varia de pessoa para pessoa.',
    valueText: (before, after) => `Mostrando ${before}% antes e ${after}% depois`,
  },
}

export const proceduresCopy = {
  eyebrow: 'Procedimentos',
  title: 'Do sorriso ao rosto, cada detalhe planejado',
  lead: 'Odontologia e harmonização facial no mesmo lugar, com um plano pensado para você.',
  evaluationNote:
    'Cada caso é único. A indicação de qualquer procedimento é definida em avaliação individual com o profissional.',
  // Instrução perto da lista. No toque, o primeiro toque abre o card e o segundo, no mesmo item,
  // abre a página. Com mouse, passar por cima já abre o card e o clique abre a página. O CSS
  // mostra só uma das frases, conforme o ponteiro do aparelho.
  hint: {
    touch: 'Toque para ver detalhes; toque de novo para abrir a página.',
    mouse: 'Passe o mouse para ver detalhes; clique para abrir a página.',
  },
  // Link dentro do card, que leva à página do procedimento.
  detailsLink: 'Ver a página completa',
  // Só para leitores de tela, acrescentado ao item que já está aberto. Frase inteira.
  openPageHint: 'Ative de novo para abrir a página do procedimento.',
  categoryLabels: {
    odontologia: 'Odontologia',
    harmonizacao: 'Harmonização facial',
  },
}

/*
 * Textos fixos da página de cada procedimento (`/procedimentos/<slug>`). O resumo de cada
 * procedimento fica em procedureDetails.js.
 */
export const procedurePageCopy = {
  backLink: 'Voltar aos procedimentos',
  // Nome acessível da lista do passo a passo; não há título visível.
  stepsLabel: 'Como funciona, passo a passo',
  notFoundTitle: 'Não encontramos este procedimento',
  notFoundText: 'O endereço não corresponde a nenhum procedimento. Volte à lista e escolha um.',
}

export const contactCopy = {
  eyebrow: 'Contato',
  title: 'Sua jornada começa com uma conversa',
  lead: 'Fale com a equipe pelo WhatsApp ou passe no José Pinheiro, em Campina Grande.',
  cardLabels: {
    whatsapp: 'Fale conosco',
    address: 'Onde estamos',
    hours: 'Quando atendemos',
  },
}
