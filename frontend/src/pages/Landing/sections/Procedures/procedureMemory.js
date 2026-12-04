/*
 * Lembra qual procedimento estava aberto na lista quando a pessoa foi para a página dele, para a
 * lista reabrir nele na volta (botão voltar do navegador). Sem isso, a lista voltaria ao primeiro
 * item: no celular o acordeão mudaria de altura e a rolagem restaurada cairia no lugar errado.
 *
 * O índice é guardado por entrada do histórico (`location.key`), e não solto: voltar, avançar e
 * voltar de novo reabre o mesmo item, e uma entrada nova (o logo, um link do menu) tem outra
 * chave e começa pelo primeiro. Fica em sessionStorage porque o histórico e a posição da rolagem
 * (que o React Router também guarda ali) sobrevivem a uma recarga da aba, e o item deve
 * acompanhá-los. É só um número por entrada, sem dado pessoal, e guarda as últimas entradas.
 */
const STORAGE_KEY = 'brilhant:procedimento-por-entrada'
const MAX_ENTRIES = 10

// Nome que o React Router dá à primeira entrada do histórico de uma aba. Ele se repete a cada site
// aberto de novo na mesma aba (endereço digitado, favorito), então só vale na carga que o guardou.
const FIRST_ENTRY_KEY = 'default'
const DOCUMENT_ID = Math.random().toString(36).slice(2)

function withStorage(action, fallback) {
  try {
    return action(sessionStorage)
  } catch {
    // Modo privado ou armazenamento bloqueado. Lembrar o item é só conveniência: sem ele, a lista
    // abre no primeiro procedimento, como numa primeira visita, e nada mais se perde.
    return fallback
  }
}

/** Lista de [chave, índice, documento], da mais antiga para a mais recente. */
function readEntries(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]')

    return Array.isArray(parsed) ? parsed.filter(Array.isArray) : []
  } catch {
    // Texto que não é JSON (outro código escreveu nessa chave): recomeça do zero, e o próximo
    // `rememberProcedure` o sobrescreve.
    return []
  }
}

/** Guarda o índice do procedimento de onde a pessoa saiu, na entrada atual do histórico. */
export function rememberProcedure(locationKey, index) {
  withStorage((storage) => {
    const others = readEntries(storage).filter(([key]) => key !== locationKey)
    const entries = [...others, [locationKey, index, DOCUMENT_ID]].slice(-MAX_ENTRIES)

    storage.setItem(STORAGE_KEY, JSON.stringify(entries))
  }, undefined)
}

/** O índice guardado nesta entrada, ou null se não há nenhum ou ele não é válido para a lista. */
export function recallProcedure(locationKey, count) {
  const entry = withStorage(
    (storage) => readEntries(storage).find(([key]) => key === locationKey),
    undefined,
  )

  if (!entry) {
    return null
  }

  const [, index, documentId] = entry

  if (locationKey === FIRST_ENTRY_KEY && documentId !== DOCUMENT_ID) {
    return null
  }

  return Number.isInteger(index) && index >= 0 && index < count ? index : null
}
