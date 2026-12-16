import { useCallback, useEffect, useRef, useState } from 'react'

// Um controle onde o foco pode ficar: no documento, fora do <body> e habilitado.
const isUsable = (element) =>
  Boolean(element) && element !== document.body && element.isConnected && !element.disabled

/**
 * Foco depois de uma ação da pessoa que recarrega a tela ou fecha uma folha ou diálogo. O navegador
 * devolve o foco a quem abriu o diálogo, mas se esse botão sumiu (o cartão saiu da lista) ou ficou
 * desabilitado ("Acabou" com o item em falta), o foco cai no <body> e o teclado recomeça do topo da
 * página, sem aviso. Este hook devolve `rescue(preferred)`, que se chama DEPOIS da ação:
 * - se o foco já está num controle utilizável, nada muda (o caso normal);
 * - senão, `preferred` (o botão que agiu: `document.activeElement` quando a pessoa agiu), se continua na tela
 *   e habilitado;
 * - senão, o título da página (o `h1` do PageHeading, `#titulo`): o leitor de tela o anuncia e o
 *   aviso de resultado fica logo abaixo dele.
 * `settled` (padrão true) adia a decisão enquanto a lista recarrega (`refreshing`), porque o cartão
 * pode sair só quando a resposta chega. Se a pessoa agiu sem o foco num controle (`preferred` é o próprio
 * <body>, como num clique de mouse no Safari), não havia foco a resgatar e nada se move. Sem `preferred`
 * (`rescue()`), o foco perdido vai direto ao título. Sem chamar `rescue`, nada se move: recargas sem ação, como a
 * do contador de pendências, não roubam o foco.
 */
export function useRescueFocus(settled = true) {
  const [request, setRequest] = useState(null)
  const handled = useRef(null)

  useEffect(() => {
    if (request === null || !settled || handled.current === request) {
      return
    }

    handled.current = request

    if (request.preferred === null || request.preferred === document.body) {
      return
    }

    if (isUsable(document.activeElement)) {
      return
    }

    const target = isUsable(request.preferred) ? request.preferred : document.getElementById('titulo')
    target?.focus()
  }, [request, settled])

  return useCallback((preferred) => setRequest({ preferred }), [])
}
