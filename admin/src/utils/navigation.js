import { routes } from '../content/navigation.js'

/**
 * Troca a página inteira (e a entrada do histórico) por outra. Fica numa função própria para
 * os testes poderem observá-la: o jsdom não implementa `location.replace`.
 */
export function replaceLocation(url) {
  window.location.replace(url)
}

/** Endereço de Entrar. `reason` diz por que a pessoa voltou (a tela mostra o aviso). */
export function loginUrl(reason) {
  return reason ? `${routes.login}?motivo=${reason}` : routes.login
}
