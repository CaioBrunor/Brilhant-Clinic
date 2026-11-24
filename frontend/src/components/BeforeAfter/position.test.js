import { describe, expect, it } from 'vitest'
import { clampPosition, positionFromKey, positionFromPointer } from './position.js'

describe('clampPosition', () => {
  it('mantém valores dentro do intervalo de 0 a 100', () => {
    expect(clampPosition(42)).toBe(42)
    expect(clampPosition(-5)).toBe(0)
    expect(clampPosition(130)).toBe(100)
  })
})

describe('positionFromPointer', () => {
  const frame = { left: 100, width: 200 }

  it('converte a posição do ponteiro em porcentagem da largura', () => {
    expect(positionFromPointer(150, frame)).toBe(25)
    expect(positionFromPointer(200, frame)).toBe(50)
  })

  it('limita o valor quando o ponteiro sai da moldura', () => {
    expect(positionFromPointer(20, frame)).toBe(0)
    expect(positionFromPointer(900, frame)).toBe(100)
  })

  it('retorna null quando a moldura ainda não tem largura', () => {
    expect(positionFromPointer(150, { left: 0, width: 0 })).toBeNull()
  })
})

describe('positionFromKey', () => {
  it('aumenta um passo com seta para a direita ou para cima', () => {
    expect(positionFromKey('ArrowRight', 50)).toBe(52)
    expect(positionFromKey('ArrowUp', 50)).toBe(52)
  })

  it('diminui um passo com seta para a esquerda ou para baixo', () => {
    expect(positionFromKey('ArrowLeft', 50)).toBe(48)
    expect(positionFromKey('ArrowDown', 50)).toBe(48)
  })

  it('usa o passo largo com Shift, PageUp e PageDown', () => {
    expect(positionFromKey('ArrowRight', 50, { large: true })).toBe(60)
    expect(positionFromKey('ArrowLeft', 50, { large: true })).toBe(40)
    expect(positionFromKey('PageUp', 50)).toBe(60)
    expect(positionFromKey('PageDown', 50)).toBe(40)
  })

  it('vai aos extremos com Home e End', () => {
    expect(positionFromKey('Home', 50)).toBe(0)
    expect(positionFromKey('End', 50)).toBe(100)
  })

  it('não ultrapassa os limites', () => {
    expect(positionFromKey('ArrowRight', 99)).toBe(100)
    expect(positionFromKey('ArrowLeft', 1)).toBe(0)
  })

  it('ignora teclas que não controlam o divisor', () => {
    expect(positionFromKey('a', 50)).toBeNull()
    expect(positionFromKey('Tab', 50)).toBeNull()
  })
})
