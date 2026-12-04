// Parametros do financeiro (docs/painel-administrativo.md, secoes 6.1 e 8.5). Registro INTERNO da
// proprietaria: nao e cobranca, nao fala em "pago", e o paciente nao ve nada disso.

// R$ 1.000.000,00 em centavos: vale para o lancamento manual e para o valor da consulta.
export const MAX_AMOUNT_CENTS = 100_000_000;
export const MAX_CATEGORY_CHARS = 40;
export const MAX_DESCRIPTION_CHARS = 140;
export const ENTRIES_PAGE_SIZE = 50;
export const MISSING_INCOME_PAGE_SIZE = 50;
// Meses do grafico de evolucao do dashboard de vendas (o mes pedido e os 5 anteriores).
export const DASHBOARD_MONTHS = 6;
// Datas plausiveis do registro (a coluna e DATE; isto barra erro de digitacao grosseiro).
export const MIN_OCCURRED_ON = "2000-01-01";
export const MAX_OCCURRED_ON = "2100-12-31";

export const MESSAGES = {
  entryNotFound: "Lançamento não encontrado.",
  appointmentNotFound: "Consulta não encontrada.",
  linkedEntry:
    "Este ganho está ligado a uma consulta. Corrija o valor da consulta ou reabra a consulta.",
  invalidTransition: "Esta consulta foi atualizada por outra pessoa. Atualize a tela.",
  outcomeTooEarly: "O valor só pode ser informado a partir do horário da consulta.",
  marketingOnlyExpense: "Gasto com divulgação só vale para gastos.",
  futureMonth: "Escolha o mês atual ou um mês passado.",
};
