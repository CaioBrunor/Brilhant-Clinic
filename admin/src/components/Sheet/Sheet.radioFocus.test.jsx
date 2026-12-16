// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { Sheet } from './Sheet.jsx'

// O jsdom não implementa o <dialog> modal: estes métodos imitam o que o navegador faz.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterAll(() => {
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
})

afterEach(cleanup)

/*
 * QA manual 12.3 (2026-12-04), defeito M-3: ao abrir "Novo lançamento" (Financeiro), o foco inicial
 * ia para o radio "Ganho", que NÃO está marcado, enquanto "Gasto" é o marcado. O leitor de tela
 * anuncia "Ganho, não marcado" e a seta do teclado já escolheria outro valor sem querer.
 * Num grupo de opções, o foco inicial de uma folha de formulário deve ir à opção marcada.
 */
describe('Sheet com focusFirstField e um grupo de opções', () => {
  it('o foco inicial vai à opção marcada, não à primeira do grupo', () => {
    render(
      <Sheet title="Novo lançamento" onClose={() => {}} focusFirstField>
        <fieldset>
          <legend>Tipo</legend>
          <label>
            <input type="radio" name="kind" value="INCOME" defaultChecked={false} />
            Ganho
          </label>
          <label>
            <input type="radio" name="kind" value="EXPENSE" defaultChecked />
            Gasto
          </label>
        </fieldset>
        <label>
          Valor
          <input type="text" />
        </label>
      </Sheet>,
    )

    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Gasto' }))
  })
})
