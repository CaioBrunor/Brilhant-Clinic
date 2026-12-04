/*
 * Pontos de quebra da casca (docs/design-painel-administrativo.md, 0.8), em `rem` (1050 / 16 =
 * 65,625): trilho acima de 1050 px, dock acima de 700 px e, abaixo disso, a barra segmentada. Só uma
 * das estruturas existe no documento por vez. O CSS usa `(max-width: 65.625rem)` e
 * `(max-width: 43.75rem)` para o outro lado do corte: estas consultas são o complemento exato deles
 * (`not all and ...`), sem faixa de 1 px sem estrutura em largura fracionária (zoom, escala do
 * sistema). A grade está em styles/layout.css.
 */
export const RAIL_QUERY = 'not all and (max-width: 65.625rem)'
export const DOCK_QUERY = 'not all and (max-width: 43.75rem)'

/**
 * Configurações: a tabela de procedimentos só cabe inteira quando a seção ocupa a linha toda (de 1024 a
 * 1247 px). A partir de 78 rem (1248 px) as seções ficam em duas colunas e os procedimentos viram linhas.
 */
export const SERVICES_TABLE_QUERY = '(min-width: 64rem) and (max-width: 77.9375rem)'
