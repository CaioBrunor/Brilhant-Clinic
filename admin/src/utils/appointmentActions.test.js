import { describe, expect, it } from 'vitest'
import { describeWhen, incomeMode, orderActions, resolveAction, visibleActions } from './appointmentActions.js'

describe('describeWhen', () => {
  it('dia curto e hora no fuso da clínica: "ter., 24 de nov., às 09:00"', () => {
    expect(describeWhen({ startsAt: '2026-11-24T12:00:00.000Z' })).toBe('ter., 24 de nov., às 09:00')
  })

  it('uma consulta às 22:00 locais não vira o dia seguinte', () => {
    expect(describeWhen({ startsAt: '2026-11-25T01:00:00.000Z' })).toBe('ter., 24 de nov., às 22:00')
  })
})

describe('resolveAction', () => {
  it('"complete" muda de nome com o perfil: Compareceu (recepção) e Marcar como realizada (proprietária)', () => {
    expect(resolveAction('complete', 'RECEPTION').label).toBe('Compareceu')
    expect(resolveAction('complete', 'OWNER').label).toBe('Marcar como realizada')
    expect(resolveAction('complete', 'RECEPTION').text('Maria', 'ter., 24 de nov., às 09:00')).toContain(
      'Só a proprietária pode desfazer',
    )
  })

  it('o texto do diálogo diz o que acontece, com o nome e o horário, e nunca promete mensagem', () => {
    const decline = resolveAction('decline', 'RECEPTION')

    expect(decline.hard).toBe(true)
    expect(decline.text('Maria Silva', 'ter., 24 de nov., às 09:00')).toBe(
      'Recusar o pedido de Maria Silva para ter., 24 de nov., às 09:00? O paciente vê "Não confirmado pela clínica" em Minha agenda. Isto não pode ser desfeito.',
    )
    expect(resolveAction('cancel', 'OWNER').text('Maria', 'x')).toContain('O sistema não avisa o paciente')
  })

  it.each(['confirm', 'decline', 'approve', 'reject', 'withdraw', 'cancel', 'complete', 'noShow', 'reopen'])(
    '%s tem rótulo, diálogo e aviso de resultado',
    (action) => {
      const content = resolveAction(action, 'OWNER')

      for (const field of ['label', 'title', 'confirmLabel', 'busyLabel']) {
        expect(content[field], field).toEqual(expect.any(String))
      }
      expect(content.text('Maria', 'x')).toContain('Maria')
      expect(content.done('Maria')).toContain('Maria')
      expect(['primary', 'alert', 'secondary']).toContain(content.variant)
    },
  )

  it('só as difíceis de desfazer abrem o diálogo com "Voltar" como principal', () => {
    const hard = ['decline', 'reject', 'withdraw', 'cancel', 'noShow', 'reopen']
    const common = ['confirm', 'approve', 'complete']

    expect(hard.every((action) => resolveAction(action, 'OWNER').hard)).toBe(true)
    expect(common.some((action) => resolveAction(action, 'OWNER').hard)).toBe(false)
  })

  it('nenhum texto fala em valor em dinheiro', () => {
    for (const action of ['confirm', 'decline', 'approve', 'reject', 'withdraw', 'cancel', 'complete', 'noShow']) {
      const content = resolveAction(action, 'OWNER')

      expect(JSON.stringify([content.label, content.title, content.text('Maria', 'x'), content.done('Maria')])).not.toMatch(
        /R\$|valor|pago|pagamento/i,
      )
    }
  })

  it('uma ação desconhecida é um erro de programação, não um botão sem texto', () => {
    expect(() => resolveAction('formatar', 'OWNER')).toThrow()
  })
})

describe('orderActions', () => {
  it('a principal primeiro e as difíceis depois, na ordem de leitura', () => {
    expect(orderActions(['cancel', 'noShow', 'decline', 'confirm', 'complete'])).toEqual([
      'confirm',
      'complete',
      'decline',
      'noShow',
      'cancel',
    ])
  })
})

describe('visibleActions (dinheiro só da proprietária)', () => {
  it('a recepção nunca vê reportIncome, mesmo que a lista o traga', () => {
    expect(visibleActions(['complete', 'noShow', 'reportIncome'], 'RECEPTION')).toEqual(['complete', 'noShow'])
  })

  it('a proprietária conclui pelo diálogo de valor: o complete cru sai do lugar dele', () => {
    expect(visibleActions(['complete', 'noShow', 'reportIncome'], 'OWNER')).toEqual(['noShow', 'reportIncome'])
  })

  it('sem reportIncome, o complete continua como está', () => {
    expect(visibleActions(['complete', 'noShow'], 'OWNER')).toEqual(['complete', 'noShow'])
  })
})

describe('incomeMode', () => {
  it('confirmada que terminou: concluir; já realizada: corrigir o valor', () => {
    expect(incomeMode({ status: 'CONFIRMED' })).toBe('conclude')
    expect(incomeMode({ status: 'COMPLETED' })).toBe('correct')
  })
})

describe('orderActions com o valor', () => {
  it('"Informar valor" vem depois de concluir e antes das ações difíceis', () => {
    expect(orderActions(['cancel', 'reportIncome', 'confirm', 'noShow'])).toEqual(['confirm', 'reportIncome', 'noShow', 'cancel'])
  })
})
