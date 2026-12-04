const KEYS = {
  horizontal: { next: 'ArrowRight', previous: 'ArrowLeft' },
  vertical: { next: 'ArrowDown', previous: 'ArrowUp' },
}

/**
 * Teclado das barras de navegação (docs/design-painel-administrativo.md, 0.9): as setas da
 * direção da barra movem o foco entre os itens, dando a volta nas pontas; `Home` vai ao primeiro
 * e `End` ao último. A seta só move o foco: `Enter` é que abre a página (cada tela é um pacote
 * a carregar). `Tab` continua passando por todos os itens. Use como `onKeyDown` do contêiner.
 */
export function moveFocusWithArrows(event, orientation) {
  if (event.ctrlKey || event.altKey || event.metaKey) {
    return
  }

  const items = [...event.currentTarget.querySelectorAll('a[href], button:not(:disabled)')]
  const current = items.indexOf(event.target.closest('a[href], button'))

  if (current === -1) {
    return
  }

  const { next, previous } = KEYS[orientation]
  const target = {
    [next]: (current + 1) % items.length,
    [previous]: (current - 1 + items.length) % items.length,
    Home: 0,
    End: items.length - 1,
  }[event.key]

  if (target === undefined) {
    return
  }

  event.preventDefault()
  items[target].focus()
}
