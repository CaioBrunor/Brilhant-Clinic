// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { recallProcedure, rememberProcedure } from './procedureMemory.js'

const STORAGE_KEY = 'brilhant:procedimento-por-entrada'

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe('procedureMemory', () => {
  it('devolve o índice guardado na entrada do histórico', () => {
    rememberProcedure('k1', 5)

    expect(recallProcedure('k1', 8)).toBe(5)
  })

  it('não apaga ao ler: voltar, avançar e voltar de novo reabre o mesmo item', () => {
    rememberProcedure('k1', 5)

    expect(recallProcedure('k1', 8)).toBe(5)
    expect(recallProcedure('k1', 8)).toBe(5)
  })

  it('uma entrada nova do histórico, com outra chave, não restaura nada', () => {
    rememberProcedure('k1', 5)

    expect(recallProcedure('k2', 8)).toBeNull()
  })

  it('cada entrada guarda o seu item, e guardar de novo substitui o da mesma entrada', () => {
    rememberProcedure('k1', 2)
    rememberProcedure('k2', 6)
    rememberProcedure('k1', 4)

    expect(recallProcedure('k1', 8)).toBe(4)
    expect(recallProcedure('k2', 8)).toBe(6)
  })

  it('guarda só as 10 últimas entradas', () => {
    for (let n = 1; n <= 12; n += 1) {
      rememberProcedure(`k${n}`, n % 8)
    }

    expect(recallProcedure('k1', 8)).toBeNull()
    expect(recallProcedure('k2', 8)).toBeNull()
    expect(recallProcedure('k3', 8)).toBe(3)
    expect(recallProcedure('k12', 8)).toBe(4)
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY))).toHaveLength(10)
  })

  it('guardar de novo uma entrada antiga a põe entre as mais recentes', () => {
    for (let n = 1; n <= 10; n += 1) {
      rememberProcedure(`k${n}`, 1)
    }
    rememberProcedure('k1', 7)
    rememberProcedure('k11', 2)

    expect(recallProcedure('k1', 8)).toBe(7)
    expect(recallProcedure('k2', 8)).toBeNull()
  })

  it.each([-1, 8, 2.5, '3', null])('ignora o índice inválido %s', (index) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([['k1', index, 'x']]))

    expect(recallProcedure('k1', 8)).toBeNull()
  })

  it('a primeira entrada da aba ("default") só vale na carga que a guardou', () => {
    rememberProcedure('default', 3)
    expect(recallProcedure('default', 8)).toBe(3)

    // Site aberto de novo na mesma aba (endereço digitado): outra carga, mesma chave "default".
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([['default', 3, 'outra-carga']]))

    expect(recallProcedure('default', 8)).toBeNull()
  })

  it('se recupera de um valor que não é JSON e de um que não é lista', () => {
    sessionStorage.setItem(STORAGE_KEY, '{quebrado')
    expect(recallProcedure('k1', 8)).toBeNull()
    rememberProcedure('k1', 4)
    expect(recallProcedure('k1', 8)).toBe(4)

    sessionStorage.setItem(STORAGE_KEY, '{"k1": 4}')
    expect(recallProcedure('k1', 8)).toBeNull()
  })

  it('segue sem erro quando o navegador bloqueia o armazenamento (modo privado)', () => {
    const blocked = () => {
      throw new DOMException('bloqueado', 'SecurityError')
    }
    vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked, removeItem: blocked })

    expect(() => rememberProcedure('k1', 2)).not.toThrow()
    expect(recallProcedure('k1', 8)).toBeNull()
  })
})
