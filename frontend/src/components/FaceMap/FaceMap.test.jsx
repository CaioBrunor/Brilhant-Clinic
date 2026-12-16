// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FACE_MAP_PAINT_ORDER } from './faceMapArt.js'
import { FaceMap } from './FaceMap.jsx'

afterEach(cleanup)

function renderMap(props = {}) {
  const handlers = { onToggle: vi.fn(), onBlocked: vi.fn(), onActivate: vi.fn() }

  const view = render(
    <FaceMap
      availableKeys={['testa', 'glabela']}
      selectedKeys={[]}
      activeKey={null}
      {...handlers}
      {...props}
    />,
  )

  return { ...view, ...handlers }
}

const region = (container, key) => container.querySelector(`[data-region="${key}"]`)

describe('FaceMap', () => {
  it('desenha as 11 regiões, das grandes para as pequenas', () => {
    const { container } = renderMap()

    const keys = [...container.querySelectorAll('[data-region]')].map((node) =>
      node.getAttribute('data-region'),
    )

    expect(keys).toEqual(FACE_MAP_PAINT_ORDER)
    expect(keys).toHaveLength(11)
  })

  it('o desenho é só um atalho: fora da árvore de acessibilidade e sem nada focável', () => {
    const { container } = renderMap({ selectedKeys: ['testa'] })

    const svg = container.querySelector('svg')

    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('focusable')).toBe('false')
    expect(container.querySelector('[tabindex], a, button, input')).toBeNull()
  })

  it('a imagem do rosto é decorativa, preguiçosa e vem em AVIF e WebP', () => {
    const { container } = renderMap()

    const picture = container.querySelector('picture')
    const types = [...picture.querySelectorAll('source')].map((source) => source.getAttribute('type'))
    const image = picture.querySelector('img')

    expect(types).toEqual(['image/avif', 'image/webp'])
    expect(image.getAttribute('alt')).toBe('')
    expect(image.getAttribute('loading')).toBe('lazy')
    expect(image.getAttribute('decoding')).toBe('async')
    expect(image.getAttribute('width')).toBe('800')
    expect(image.getAttribute('height')).toBe('1040')
    expect(picture.querySelector('source').getAttribute('srcset')).toMatch(/ 800w.* 560w.* 400w/)
    expect(picture.querySelector('source').getAttribute('sizes')).toBeTruthy()
  })

  it('o svg fica sobre a imagem, com a mesma proporção, e já não desenha traços', () => {
    const { container } = renderMap()

    const frame = container.querySelector('.face-map__frame')

    expect(frame.querySelector('picture')).toBeTruthy()
    expect(frame.querySelector('svg').getAttribute('viewBox')).toBe('0 0 800 1040')
    expect(container.querySelector('.face-map__line, .face-map__hair, .face-map__dot')).toBeNull()
  })

  it('marca cada região como disponível, escolhida ou neutra', () => {
    const { container } = renderMap({ selectedKeys: ['glabela'] })

    expect(region(container, 'testa').getAttribute('data-state')).toBe('available')
    expect(region(container, 'glabela').getAttribute('data-state')).toBe('selected')
    expect(region(container, 'nariz').getAttribute('data-state')).toBe('off')
  })

  it('a escolhida não tem check no desenho (o check está só na lista)', () => {
    const { container } = renderMap({ selectedKeys: ['testa', 'glabela'] })

    expect(region(container, 'testa').getAttribute('data-state')).toBe('selected')
    expect(container.querySelector('svg circle, svg [class*="mark"]')).toBeNull()
  })

  it('a região indisponível não tem contorno de área de toque nem tabindex', () => {
    const { container } = renderMap()

    const off = region(container, 'nariz')

    expect(off.getAttribute('data-state')).toBe('off')
    expect(off.querySelector('.face-map__hit')).toBeNull()
    expect(off.hasAttribute('tabindex')).toBe(false)
  })

  it('a região ativa leva data-active', () => {
    const { container } = renderMap({ activeKey: 'testa' })

    expect(region(container, 'testa').getAttribute('data-active')).toBe('true')
    expect(region(container, 'glabela').hasAttribute('data-active')).toBe(false)
  })

  it('tocar numa região do procedimento alterna a escolha e a deixa ativa', () => {
    const { container, onToggle, onActivate } = renderMap()

    fireEvent.click(region(container, 'testa'))

    expect(onToggle).toHaveBeenCalledWith('testa')
    expect(onActivate).toHaveBeenCalledWith('testa')
  })

  it('tocar numa região neutra não escolhe nada e avisa que ela não está disponível', () => {
    const { container, onToggle, onBlocked } = renderMap()

    fireEvent.click(region(container, 'nariz'))

    expect(onToggle).not.toHaveBeenCalled()
    expect(onBlocked).toHaveBeenCalledWith('nariz')
  })

  it('passar o mouse acende só as regiões do procedimento', () => {
    const { container, onActivate } = renderMap()

    fireEvent.mouseEnter(region(container, 'glabela'))
    fireEvent.mouseLeave(region(container, 'glabela'))
    fireEvent.mouseEnter(region(container, 'nariz'))

    expect(onActivate.mock.calls).toEqual([['glabela'], [null]])
  })

  it('as regiões pequenas ganham a área de toque ampliada pelo dado da arte', () => {
    const { container } = renderMap({ availableKeys: ['glabela', 'testa'] })

    expect(region(container, 'glabela').querySelector('.face-map__hit').getAttribute('data-hit')).toBe('28')
    expect(region(container, 'testa').querySelector('.face-map__hit')).toBeNull()
  })

  it('não usa estilo inline', () => {
    const { container } = renderMap({ selectedKeys: ['testa'] })

    expect(container.querySelector('[style]')).toBeNull()
  })
})
