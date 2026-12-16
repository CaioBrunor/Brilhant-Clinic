// Parametros do estoque com quantidade (docs/painel-administrativo.md, secao 18).

// Quantidade inteira de 0 a 99.999 (fracao fica fora: conta-se na menor unidade usada, D39).
export const MAX_QUANTITY = 99_999;
// Valor unitario: o que a clinica paga por unidade, em centavos (R$ 1 milhao, como o resto do painel).
export const MAX_UNIT_PRICE_CENTS = 100_000_000;
// Procedimentos por produto e quanto cada atendimento consome.
export const MAX_USAGES_PER_ITEM = 30;
export const MAX_PER_APPOINTMENT = 999;
// Historico de movimentos que a folha mostra.
export const MOVEMENTS_PAGE_SIZE = 30;

// Unidades: lista fixa (cada uma tem singular e plural no conteudo do painel). Codigo em texto, nao ENUM.
export const STOCK_UNITS = Object.freeze([
  "unidade",
  "frasco",
  "ampola",
  "seringa",
  "caixa",
  "pacote",
  "tubo",
  "par",
]);
export const DEFAULT_UNIT = "unidade";

// Motivos da correcao: lista fechada, sem texto livre.
export const CORRECTION_REASONS = Object.freeze(["COUNT", "LOSS", "DISCARD", "OTHER"]);

// Nome do movimento na API (RESTOCKED do banco vira RESTOCK).
export const MOVEMENT_KIND = Object.freeze({
  INITIAL: "INITIAL",
  RESTOCKED: "RESTOCK",
  CONSUMPTION: "CONSUMPTION",
  CORRECTION: "CORRECTION",
});

export const MESSAGES = {
  notFound: "Produto não encontrado.",
  exists: "Já existe um produto com este nome.",
  inactive: "Este produto foi removido.",
  quantityChanged: "A quantidade mudou desde que você abriu. Confira o valor atual e tente de novo.",
  sameQuantity: "Informe uma quantidade diferente da atual.",
  tooMuch: "A quantidade total não pode passar de 99.999.",
  usageService: "Escolha apenas procedimentos ativos.",
};
