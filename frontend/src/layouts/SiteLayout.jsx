import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Footer } from '../components/Footer/Footer.jsx'
import { Header } from '../components/Header/Header.jsx'
import { PwaNotices } from '../components/PwaNotices/PwaNotices.jsx'
import { SpotlightCursor } from '../components/SpotlightCursor/SpotlightCursor.jsx'
import { AuthProvider } from '../contexts/AuthContext.jsx'
import './SiteLayout.css'

/**
 * Estrutura comum das páginas: cabeçalho, conteúdo e rodapé, mais a luz que segue o mouse.
 * Também fornece a sessão (AuthProvider) ao cabeçalho e às páginas.
 */
export function SiteLayout() {
  const location = useLocation()
  const lastPathname = useRef(location.pathname)

  // Ao navegar para uma âncora (/#contato), o <ScrollRestoration> rola até a
  // seção. Aqui o foco acompanha, para que o teclado e os leitores de tela
  // continuem a partir dela. Sem âncora, ao mudar de página (criar conta, entrar, sair) o
  // botão que tinha o foco some; o foco vai para o conteúdo principal, sem rolar. Na primeira
  // carga e quando só a consulta muda, o foco não é tocado.
  useEffect(() => {
    const changedPage = lastPathname.current !== location.pathname
    lastPathname.current = location.pathname

    if (location.hash) {
      document.getElementById(decodeURIComponent(location.hash.slice(1)))?.focus({ preventScroll: true })
    } else if (changedPage) {
      document.getElementById('conteudo')?.focus({ preventScroll: true })
    }
  }, [location])

  return (
    <AuthProvider>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <Header />
      <main id="conteudo" className="site-main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <PwaNotices />
      <SpotlightCursor />
      <ScrollRestoration />
    </AuthProvider>
  )
}
