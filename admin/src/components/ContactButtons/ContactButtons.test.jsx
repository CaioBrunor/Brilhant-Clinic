// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ContactButtons } from './ContactButtons.jsx'

afterEach(cleanup)

describe('ContactButtons', () => {
  it('mostra o telefone formatado e dois links montados do número normalizado, sem mensagem pronta', () => {
    render(<ContactButtons phone="+5583988081231" />)

    expect(screen.getByText('(83) 98808-1231')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ligar' }).getAttribute('href')).toBe('tel:+5583988081231')

    const whatsapp = screen.getByRole('link', { name: 'WhatsApp (abre em nova aba)' })
    expect(whatsapp.getAttribute('href')).toBe('https://wa.me/5583988081231')
    expect(whatsapp.getAttribute('target')).toBe('_blank')
    expect(whatsapp.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('um número que não está normalizado só aparece em texto: nenhum link é montado', () => {
    render(<ContactButtons phone="(83) 98808-1231" />)

    expect(screen.getByText('(83) 98808-1231')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
