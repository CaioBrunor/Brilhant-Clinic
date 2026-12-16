// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OptionListField } from './OptionListField.jsx'

afterEach(cleanup)

const OPTIONS = [
  { value: 0, label: 'Dipirona' },
  { value: 1, label: 'Penicilina' },
  { value: 2, label: 'Nenhuma', exclusive: true },
]

function Controlled({ multiple, initial, onChange, ...props }) {
  const [value, setValue] = useState(initial)

  return (
    <OptionListField
      legend="Alergias"
      options={OPTIONS}
      multiple={multiple}
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange?.(next)
      }}
      {...props}
    />
  )
}

describe('OptionListField de escolha única', () => {
  it('é um grupo de rádios nomeado pela legenda, com a opção atual marcada', () => {
    render(<Controlled initial={1} />)

    expect(screen.getByRole('group', { name: 'Alergias' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Penicilina' }).checked).toBe(true)
    expect(screen.getByRole('radio', { name: 'Dipirona' }).checked).toBe(false)
  })

  it('escolher uma opção avisa o valor dela', () => {
    const onChange = vi.fn()
    render(<Controlled initial={null} onChange={onChange} />)

    fireEvent.click(screen.getByRole('radio', { name: 'Dipirona' }))

    expect(onChange).toHaveBeenCalledWith(0)
  })

  it('sem resposta, nenhuma opção vem marcada', () => {
    render(<Controlled initial={null} />)

    expect(screen.getAllByRole('radio').some((radio) => radio.checked)).toBe(false)
  })
})

describe('OptionListField de múltipla escolha', () => {
  it('são caixas de marcar, com as opções do valor marcadas', () => {
    render(<Controlled multiple initial={[0]} />)

    expect(screen.getByRole('checkbox', { name: 'Dipirona' }).checked).toBe(true)
    expect(screen.getByRole('checkbox', { name: 'Penicilina' }).checked).toBe(false)
  })

  it('marcar soma e desmarcar tira, na ordem das opções', () => {
    const onChange = vi.fn()
    render(<Controlled multiple initial={[1]} onChange={onChange} />)

    fireEvent.click(screen.getByRole('checkbox', { name: 'Dipirona' }))
    expect(onChange).toHaveBeenLastCalledWith([0, 1])

    fireEvent.click(screen.getByRole('checkbox', { name: 'Penicilina' }))
    expect(onChange).toHaveBeenLastCalledWith([0])
  })

  it('marcar a opção exclusiva desmarca as outras e avisa', () => {
    const onChange = vi.fn()
    render(<Controlled multiple initial={[0, 1]} onChange={onChange} />)

    fireEvent.click(screen.getByRole('checkbox', { name: 'Nenhuma' }))

    expect(onChange).toHaveBeenLastCalledWith([2])
    expect(screen.getByRole('status').textContent).toBe('As outras opções foram desmarcadas.')
  })

  it('marcar outra opção com a exclusiva marcada desmarca a exclusiva e avisa', () => {
    const onChange = vi.fn()
    render(<Controlled multiple initial={[2]} onChange={onChange} />)

    fireEvent.click(screen.getByRole('checkbox', { name: 'Dipirona' }))

    expect(onChange).toHaveBeenLastCalledWith([0])
    expect(screen.getByRole('status').textContent).toBe('"Nenhuma" foi desmarcada.')
  })
})

describe('OptionListField: legenda, erro e opcional', () => {
  it('"(opcional)" entra na legenda quando a pergunta não é obrigatória', () => {
    render(<Controlled initial={null} optional />)

    expect(screen.getByRole('group', { name: /Alergias.*opcional/ })).toBeTruthy()
  })

  it('o erro aparece com texto e liga o grupo a ele', () => {
    render(<Controlled initial={null} error="Responda esta pergunta." />)

    const group = screen.getByRole('group', { name: /Alergias/ })

    expect(group.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(group.getAttribute('aria-describedby')).textContent).toBe('Responda esta pergunta.')
  })
})
