import { describe, expect, it } from 'vitest'
import {
  initialTabsState,
  nextIndexForKey,
  tabsReducer,
} from './procedureTabs.js'

describe('tabsReducer', () => {
  it('começa no primeiro item, com a troca automática ligada', () => {
    expect(initialTabsState).toEqual({ index: 0, autoplay: true, restartToken: 0 })
  })

  it('a troca automática avança para o próximo e volta ao início no fim', () => {
    let state = tabsReducer(initialTabsState, { type: 'advance', count: 3 })
    expect(state.index).toBe(1)

    state = tabsReducer(state, { type: 'advance', count: 3 })
    state = tabsReducer(state, { type: 'advance', count: 3 })
    expect(state.index).toBe(0)
  })

  it('a troca automática não reinicia o ciclo de animação', () => {
    const state = tabsReducer(initialTabsState, { type: 'advance', count: 3 })

    expect(state.restartToken).toBe(0)
  })

  it('escolher outro item encerra a troca automática e reinicia o ciclo', () => {
    const state = tabsReducer(initialTabsState, { type: 'select', index: 4 })

    expect(state).toEqual({ index: 4, autoplay: false, restartToken: 1 })
  })

  it('escolher o item que já está na tela encerra a troca sem reiniciar o ciclo', () => {
    const state = tabsReducer(initialTabsState, { type: 'select', index: 0 })

    expect(state).toEqual({ index: 0, autoplay: false, restartToken: 0 })
  })

  it('depois da interação, a troca automática não avança mais', () => {
    const chosen = tabsReducer(initialTabsState, { type: 'select', index: 2 })
    const state = tabsReducer(chosen, { type: 'advance', count: 9 })

    expect(state).toBe(chosen)
  })

  it('escolher de novo o mesmo item, já sem troca automática, não muda nada', () => {
    const chosen = tabsReducer(initialTabsState, { type: 'select', index: 2 })

    expect(tabsReducer(chosen, { type: 'select', index: 2 })).toBe(chosen)
  })
})

describe('nextIndexForKey', () => {
  it('setas para baixo e para a direita avançam, com volta ao início', () => {
    expect(nextIndexForKey('ArrowDown', 1, 9)).toBe(2)
    expect(nextIndexForKey('ArrowRight', 8, 9)).toBe(0)
  })

  it('setas para cima e para a esquerda voltam, com volta ao fim', () => {
    expect(nextIndexForKey('ArrowUp', 3, 9)).toBe(2)
    expect(nextIndexForKey('ArrowLeft', 0, 9)).toBe(8)
  })

  it('Home e End vão aos extremos', () => {
    expect(nextIndexForKey('Home', 5, 9)).toBe(0)
    expect(nextIndexForKey('End', 5, 9)).toBe(8)
  })

  it('ignora as demais teclas', () => {
    expect(nextIndexForKey('Enter', 5, 9)).toBeNull()
    expect(nextIndexForKey('a', 5, 9)).toBeNull()
  })
})
