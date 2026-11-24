/**
 * Rota com o parâmetro `retorno`, para o destino sobreviver ao desvio entre login e cadastro.
 * `returnPath` já deve ter passado por safeReturnPath; sem ele (null), a rota segue pura.
 */
export function buildReturnLink(route, returnPath) {
  return returnPath ? `${route}?retorno=${encodeURIComponent(returnPath)}` : route
}
