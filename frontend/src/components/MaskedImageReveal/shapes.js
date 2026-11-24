/*
 * Desenhos do recorte, numa área de 500 por 500. Cada peça guarda o centro
 * (cx, cy), de onde ela escala durante a animação.
 */

function piece(x, y, width, height, rx) {
  return { x, y, width, height, rx, cx: x + width / 2, cy: y + height / 2 }
}

// Retângulos de tamanhos diferentes, como um mosaico.
const bento = [
  piece(20, 20, 200, 280, 12),
  piece(20, 320, 200, 160, 12),
  piece(240, 20, 240, 140, 12),
  piece(240, 180, 110, 160, 12),
  piece(370, 180, 110, 160, 12),
  piece(240, 360, 240, 120, 12),
]

// Nove quadrados em grade de três por três.
const grid = Array.from({ length: 9 }, (_, index) =>
  piece((index % 3) * 160 + 20, Math.floor(index / 3) * 160 + 20, 140, 140, 4),
)

// Sete barras verticais arredondadas, que lembram o vidro canelado da marca.
const flutes = Array.from({ length: 7 }, (_, index) => piece(index * 68 + 20, 20, 52, 460, 26))

export const SHAPES = { bento, grid, flutes }
export const SHAPE_KINDS = ['bento', 'grid', 'flutes']

/** Os itens alternam os três desenhos na ordem. */
export function shapeKindForIndex(index) {
  return SHAPE_KINDS[index % SHAPE_KINDS.length]
}
