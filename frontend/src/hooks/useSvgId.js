import { useId } from 'react'

/**
 * Prefixo único para ids internos de um SVG (gradientes, clipPaths).
 * Ids de SVG valem para o documento inteiro, então duas ilustrações na mesma
 * página precisam de prefixos diferentes. O useId do React pode conter
 * caracteres que quebram referências `url(#id)`; aqui eles são removidos.
 */
export function useSvgId(name) {
  const reactId = useId().replace(/[^a-zA-Z0-9]/g, '')

  return `${name}-${reactId}`
}
