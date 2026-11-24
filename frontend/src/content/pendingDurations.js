/*
 * Procedimentos cuja duração a clínica ainda NÃO confirmou: a tela mostra "a confirmar com a
 * clínica" no lugar do número. Retire o slug daqui quando a duração real for confirmada.
 *
 * O valor de cada procedimento vem só do banco (`priceCents`). Sem ele, a tela mostra "a
 * confirmar com a clínica" (decisão do usuário em 2026-11-24: nada de valor inventado na tela).
 */
export const durationToConfirmSlugs = ['clareamento-dental']
