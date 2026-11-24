import { useCallback, useRef } from 'react'

/*
 * Liga o giro do brilho (Button.css) só nos botões que estão na tela: fora dela, a animação
 * pararia de aparecer, mas continuaria fazendo o navegador trabalhar a cada atualização do
 * monitor. Um único IntersectionObserver vigia todos os botões e marca `data-shine`.
 */
let observer = null

function getObserver() {
  if (!observer && typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.dataset.shine = entry.isIntersecting ? 'on' : 'off'
      }
    })
  }

  return observer
}

/** Começa a vigiar o botão. Devolve a função que para. Sem IntersectionObserver, fica ligado. */
export function watchShine(element) {
  const shared = getObserver()

  if (!shared) {
    element.dataset.shine = 'on'
    return () => {}
  }

  shared.observe(element)
  return () => shared.unobserve(element)
}

function assignRef(ref, value) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref) {
    ref.current = value
  }
}

/**
 * Ref do botão: vigia o brilho e repassa o elemento ao `ref` de quem usa o Button (o hero
 * usa para levar o brilho no laço dele). Recebe `null` ao desmontar: o Link do React Router
 * junta refs e não repassa a função de limpeza do React 19.
 */
export function useShineRef(forwardedRef) {
  const stopRef = useRef(null)

  return useCallback(
    (element) => {
      stopRef.current?.()
      stopRef.current = element ? watchShine(element) : null
      assignRef(forwardedRef, element)
    },
    [forwardedRef],
  )
}
