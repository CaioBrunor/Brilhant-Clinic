import './Skeleton.css'

/**
 * Barra de esqueleto, com a forma do conteúdo que vai chegar. É decorativa: quem a usa diz o
 * que carrega num <output> oculto. Só aparece depois de 150 ms (carregamentos rápidos não
 * piscam). `size`: 'full' (padrão), 'long' (70%) ou 'short' (55%).
 */
export function Skeleton({ size = 'full' }) {
  return <span className={`skeleton skeleton--${size}`} aria-hidden="true" />
}
