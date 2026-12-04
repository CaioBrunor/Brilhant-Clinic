import { afterEach } from 'vitest'

// O título da aba é um efeito colateral global do documento: sem isto, o título de um teste
// sobra para o seguinte do mesmo arquivo (por exemplo, "(4) Agenda" depois de um teste de pendências)
// e uma asserção feita antes do efeito da tela nova passaria ou falharia por sorte.
afterEach(() => {
  if (typeof document !== 'undefined') {
    document.title = ''
  }
})
