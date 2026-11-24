/*
 * Balanço dos feixes de luz do hero (.hero__rays-layer--a e --b, em Hero.css): cada
 * camada gira entre 1 e 2 graus e muda de opacidade, em vaivém, com durações diferentes
 * para os feixes se cruzarem.
 *
 * O balanço é calculado aqui, e não em animação CSS, para andar no relógio da figura
 * (heroMotion.js, 30 quadros por segundo). Em CSS, a tela redesenharia o hero inteiro a
 * cada atualização do monitor (até 165 vezes por segundo), e cada redesenho do hero é
 * caro para a GPU por causa das misturas de cor (mix-blend-mode). O movimento é lento,
 * cerca de 0,2 grau por segundo: a 30 quadros ele continua liso.
 */

/** Uma entrada por camada, na ordem do HTML. Tempos em segundos; ângulos em graus. */
export const RAY_LAYERS = [
  { period: 14, from: { opacity: 1, rotate: -1.5 }, to: { opacity: 0.55, rotate: 1.5 } },
  { period: 19, from: { opacity: 0.55, rotate: 1.2 }, to: { opacity: 1, rotate: -1.2 } },
]

/**
 * Suave na partida e na chegada. Fica a no máximo 2% do percurso do `ease-in-out` do CSS
 * usado antes: 0,06 grau na rotação e 0,01 na opacidade.
 */
function easeInOut(progress) {
  return 0.5 - 0.5 * Math.cos(Math.PI * progress)
}

/** Progresso de 0 a 1 num vaivém: vai em `period` segundos e volta em outros `period`. */
function swayProgress(time, period) {
  const cycle = time / period
  const lap = Math.floor(cycle)
  const local = cycle - lap

  return easeInOut(lap % 2 === 0 ? local : 1 - local)
}

/** Opacidade e rotação (graus) de cada camada no instante `time`, em segundos. */
export function raysAt(time) {
  return RAY_LAYERS.map(({ period, from, to }) => {
    const progress = swayProgress(time, period)

    return {
      opacity: from.opacity + (to.opacity - from.opacity) * progress,
      rotate: from.rotate + (to.rotate - from.rotate) * progress,
    }
  })
}
