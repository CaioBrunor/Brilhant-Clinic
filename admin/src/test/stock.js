/*
 * Apoio dos testes do Estoque: um produto no formato do contrato (docs/painel-administrativo.md, 18.4).
 * `unitPriceCents` só existe para quem tem `finance.view`: passe `{ unitPriceCents: undefined }` para a
 * resposta da recepção (a chave nem vem).
 */
export const stockItem = (overrides = {}) => ({
  id: 'i1',
  name: 'Ácido hialurônico',
  unit: 'frasco',
  quantity: 49,
  quantityKnown: true,
  active: true,
  hasMovements: true,
  status: 'IN_STOCK',
  usage: [],
  unitPriceCents: 12000,
  ...overrides,
})

/** Produto em falta: quantidade 0 já conferida. */
export const outOfStock = (overrides = {}) => stockItem({ quantity: 0, status: 'OUT', ...overrides })

/** Produto que veio do estoque antigo, sem quantidade conferida. */
export const toCheck = (overrides = {}) => stockItem({ quantity: 0, quantityKnown: false, status: 'CHECK', ...overrides })
