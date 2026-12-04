// Aplica o tema antes de o React carregar, para a tela não piscar na cor errada.
// Mesma chave e mesmas cores de src/utils/theme.js.
;(function () {
  var KEY = 'brilhant-painel-tema'
  var theme = null
  try {
    theme = window.localStorage.getItem(KEY)
  } catch {
    // Sem localStorage (modo privado antigo): o tema segue o aparelho.
    theme = null
  }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  var root = document.documentElement
  root.setAttribute('data-theme', theme)
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#1A120B' : '#D6C092')
})()
