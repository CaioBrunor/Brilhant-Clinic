/*
 * Procedimentos listados no CLAUDE.md, seção 2.
 *
 * As descrições são PROVISÓRIAS: definições gerais, sem indicação clínica,
 * preço ou promessa de resultado. Nomes e textos finais precisam ser
 * revisados pela clínica antes da publicação.
 */
export const procedureCategories = [
  {
    id: 'odontologia',
    title: 'Procedimentos odontológicos',
    items: [
      {
        name: 'Design de sorriso',
        slug: 'design-de-sorriso',
        image: '/images/procedimentos/design-de-sorriso.webp',
        imageAlt: 'Compasso dourado sobre o desenho a lápis de um sorriso',
        description:
          'Planejamento digital do sorriso antes do procedimento, considerando o rosto e os dentes.',
      },
      {
        name: 'Facetas',
        slug: 'facetas',
        image: '/images/procedimentos/facetas.webp',
        imageAlt: 'Facetas de porcelana translúcidas expostas como joias numa bandeja de veludo',
        description:
          'Lâminas finas aplicadas sobre a face frontal dos dentes, que podem mudar sua forma e cor.',
      },
      {
        name: 'Facetas em resina',
        slug: 'facetas-em-resina',
        image: '/images/procedimentos/facetas-em-resina.webp',
        imageAlt: 'Seringas de resina e espátula de escultura dourada sobre couro marrom',
        description:
          'Facetas modeladas em resina composta, aplicadas diretamente sobre a superfície dos dentes.',
      },
      {
        name: 'Clareamento dental',
        slug: 'clareamento-dental',
        image: '/images/procedimentos/clareamento-dental.webp',
        imageAlt: 'Escala de cores dentárias aberta em leque sobre seda champanhe',
        description:
          'Procedimento que clareia a cor dos dentes, feito com produtos específicos sob supervisão do profissional.',
      },
    ],
  },
  {
    id: 'harmonizacao',
    title: 'Harmonização facial',
    items: [
      {
        name: 'Botox',
        slug: 'botox',
        image: '/images/procedimentos/botox.webp',
        imageAlt: 'Escultura dourada de um rosto feminino sereno, de olhos fechados',
        detail: 'toxina botulínica',
        description:
          'Aplicação de toxina botulínica em pontos definidos na avaliação com o profissional.',
      },
      {
        name: 'Bioestimulador de colágeno',
        slug: 'bioestimulador-de-colageno',
        image: '/images/procedimentos/bioestimulador-de-colageno.webp',
        imageAlt: 'Malha abstrata de fibras douradas entrelaçadas',
        description:
          'Aplicação de substâncias que estimulam a produção de colágeno pela própria pele.',
      },
      {
        name: 'Rinomodelação',
        slug: 'rinomodelacao',
        image: '/images/procedimentos/rinomodelacao.webp',
        imageAlt: 'Escultura dourada de perfil feminino, com a linha do nariz iluminada',
        description:
          'Procedimento que remodela o contorno do nariz sem cirurgia, com aplicação de preenchedor.',
      },
      {
        name: 'Tratamento do bigode chinês',
        slug: 'bigode-chines',
        image: '/images/procedimentos/bigode-chines.webp',
        imageAlt: 'Detalhe de escultura dourada sorrindo, entre o nariz e o canto da boca',
        description:
          'Tratamento dos sulcos entre o nariz e os cantos da boca, definido em avaliação.',
      },
    ],
  },
]

/** Todos os procedimentos em uma só sequência, cada um com o id da categoria. */
export const procedures = procedureCategories.flatMap((category) =>
  category.items.map((item) => ({ ...item, categoryId: category.id })),
)

/** O procedimento do endereço `/procedimentos/<slug>`, ou undefined se o slug não existe. */
export function findProcedure(slug) {
  return procedures.find((procedure) => procedure.slug === slug)
}
