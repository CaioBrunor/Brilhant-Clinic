// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SwitchField } from './SwitchField.jsx'

afterEach(cleanup)

describe('SwitchField', () => {
  it('é um interruptor com nome, dica e estado lidos', () => {
    render(<SwitchField label="Bloquear dias" hint="Fecha a agenda." defaultChecked={false} />)

    const control = screen.getByRole('switch', { name: 'Bloquear dias' })

    expect(control.checked).toBe(false)
    expect(control.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(control.getAttribute('aria-describedby')).textContent).toBe('Fecha a agenda.')
  })

  it('traz as palavras do estado, escondidas do leitor de tela (o role já diz o estado)', () => {
    render(<SwitchField label="Estoque" checked={false} onChange={() => {}} />)

    expect(screen.getByText('Ligado').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByText('Desligado').getAttribute('aria-hidden')).toBe('true')
  })

  it('aceita as palavras do estado de outro gênero ("Ligada" e "Desligada")', () => {
    render(<SwitchField label="Testa" checked stateLabels={['Ligada', 'Desligada']} onChange={() => {}} />)

    expect(screen.getByText('Ligada')).toBeTruthy()
    expect(screen.getByText('Desligada')).toBeTruthy()
  })

  it('o rótulo inteiro liga e desliga', () => {
    const onChange = vi.fn()
    render(<SwitchField label="Estoque" checked={false} onChange={onChange} />)

    fireEvent.click(screen.getByText('Estoque'))

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('desabilitado, não muda e o motivo escrito fica na dica', () => {
    const onChange = vi.fn()
    render(<SwitchField label="Preencher" hint="Ligue Ver primeiro." disabled checked={false} onChange={onChange} />)

    const control = screen.getByRole('switch', { name: 'Preencher' })

    expect(control.disabled).toBe(true)
    expect(screen.getByText('Ligue Ver primeiro.')).toBeTruthy()
  })

  it('o ícone de confirmação é decorativo', () => {
    render(<SwitchField label="Estoque" checked onChange={() => {}} />)

    expect(document.querySelector('.switch-field__check').getAttribute('aria-hidden')).toBe('true')
  })

  it('funciona com o register do React Hook Form', () => {
    const seen = []

    function Form() {
      const { register, watch } = useForm({ defaultValues: { stock: true } })
      seen.push(watch('stock'))
      return <SwitchField label="Estoque" {...register('stock')} />
    }

    render(<Form />)
    const control = screen.getByRole('switch', { name: 'Estoque' })

    expect(control.checked).toBe(true)

    fireEvent.click(control)

    expect(control.checked).toBe(false)
    expect(seen.at(-1)).toBe(false)
  })
})
