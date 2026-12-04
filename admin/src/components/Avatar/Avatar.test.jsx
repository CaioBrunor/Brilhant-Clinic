// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Avatar } from './Avatar.jsx'

afterEach(cleanup)

const imageOf = (container) => container.querySelector('img')

describe('Avatar', () => {
  it('sem foto, mostra só a inicial do nome, em maiúscula', () => {
    const { container } = render(<Avatar name="  brunna Emanuelly" />)

    expect(screen.getByText('B')).toBeTruthy()
    expect(imageOf(container)).toBeNull()
    expect(container.firstChild.className).not.toContain('avatar--photo')
  })

  it('com foto, desenha a imagem decorativa por cima da inicial, com o tamanho fixo', () => {
    const { container } = render(<Avatar name="Brunna" photoUrl="/api/admin/staff-photos/s1?v=2" size="sm" />)

    const image = imageOf(container)
    expect(screen.getByText('B')).toBeTruthy()
    expect(image.getAttribute('src')).toBe('/api/admin/staff-photos/s1?v=2')
    expect(image.getAttribute('alt')).toBe('')
    expect(image.getAttribute('width')).toBe('32')
    expect(image.getAttribute('height')).toBe('32')
    expect(image.getAttribute('decoding')).toBe('async')
    expect(image.getAttribute('loading')).toBeNull()
    expect(container.firstChild.className).toContain('avatar--photo')
  })

  it.each([
    ['sm', '32'],
    ['md', '40'],
    ['lg', '96'],
  ])('o tamanho %s pede uma imagem de %s px', (size, pixels) => {
    const { container } = render(<Avatar name="Maria" photoUrl="/foto" size={size} />)

    expect(imageOf(container).getAttribute('width')).toBe(pixels)
    expect(container.firstChild.className).toContain(`avatar--${size}`)
  })

  it('a imagem só aparece depois de carregar; até lá, a inicial é o carregamento', () => {
    const { container } = render(<Avatar name="Maria" photoUrl="/foto" />)
    const image = imageOf(container)

    expect(image.className).not.toContain('avatar__image--loaded')

    fireEvent.load(image)

    expect(image.className).toContain('avatar__image--loaded')
  })

  it('se a imagem falha (rede, 404, arquivo ruim), a imagem some e a inicial fica', () => {
    const { container } = render(<Avatar name="Maria" photoUrl="/foto" />)

    fireEvent.error(imageOf(container))

    expect(imageOf(container)).toBeNull()
    expect(screen.getByText('M')).toBeTruthy()
    expect(container.firstChild.className).not.toContain('avatar--photo')
  })

  it('mudar a foto tenta de novo depois de uma falha', () => {
    const { container, rerender } = render(<Avatar name="Maria" photoUrl="/foto?v=1" />)
    fireEvent.error(imageOf(container))
    expect(imageOf(container)).toBeNull()

    rerender(<Avatar name="Maria" photoUrl="/foto?v=2" />)

    expect(imageOf(container).getAttribute('src')).toBe('/foto?v=2')
  })

  it('decorativo por padrão: o disco fica fora da árvore de acessibilidade', () => {
    const { container } = render(<Avatar name="Maria" photoUrl="/foto" />)

    expect(container.firstChild.getAttribute('aria-hidden')).toBe('true')
  })

  it('com `alt`, a imagem tem texto alternativo e o disco aparece para o leitor de tela', () => {
    render(<Avatar name="Maria" photoUrl="/foto" alt="Sua foto de perfil" size="lg" />)

    expect(screen.getByRole('img', { name: 'Sua foto de perfil' })).toBeTruthy()
    expect(screen.getByRole('img').closest('.avatar').getAttribute('aria-hidden')).toBeNull()
  })

  it('a inicial nunca é lida: a frase de estado ao lado já diz quem é', () => {
    render(<Avatar name="Maria" />)

    expect(screen.getByText('M').getAttribute('aria-hidden')).toBe('true')
  })
})
