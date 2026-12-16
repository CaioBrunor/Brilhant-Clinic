import { configure } from '@testing-library/dom'
import { afterEach } from 'vitest'

// `findBy*` e `waitFor` esperam até 4 s (o padrão é 1 s). Com a suíte inteira rodando em paralelo, a máquina fica
// ocupada e uma tela que carrega sob demanda (chunk lazy, requisição simulada) leva mais de 1 s para aparecer: o teste
// passava sozinho e falhava na suíte. Só aumenta o limite de espera; quem passa continua passando na mesma hora.
configure({ asyncUtilTimeout: 4000 })

// O título da aba é um efeito colateral global do documento: sem isto, o título de um teste
// sobra para o seguinte do mesmo arquivo (por exemplo, "(4) Agenda" depois de um teste de pendências)
// e uma asserção feita antes do efeito da tela nova passaria ou falharia por sorte.
afterEach(() => {
  if (typeof document !== 'undefined') {
    document.title = ''
  }
})
