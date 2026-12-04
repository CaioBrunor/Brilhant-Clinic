import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { setUnauthenticatedHandler } from '../services/apiClient.js'
import { fetchSession, loginRequest, logoutRequest } from '../services/adminApi.js'
import { loginUrl, replaceLocation } from '../utils/navigation.js'
import { StaffAuthContext } from './staffAuthContext.js'

const LOADING = { status: 'loading' }
const ANONYMOUS = { status: 'anonymous' }
const UNAVAILABLE = { status: 'unavailable' }

// O resultado da checagem inicial só vale enquanto nada mais decidiu a sessão.
const ifStillLoading = (next) => (current) => (current.status === 'loading' ? next : current)

/**
 * Sessão da equipe. Tudo vive só em memória: o cookie HttpOnly guarda a sessão e nada vai para
 * localStorage, sessionStorage ou IndexedDB. Ao abrir o app, o /me restaura a sessão.
 *
 * Sair e o 401 no meio do uso seguem o mesmo caminho (docs/painel-administrativo.md, 2.7):
 * o estado passa a "ended", o provider deixa de renderizar as telas e só DEPOIS (num efeito, já
 * com a tela desmontada) a página é trocada por Entrar. Assim o botão "voltar" não mostra dados.
 */
export function StaffAuthProvider({ children }) {
  const [session, setSession] = useState(LOADING)
  const check = useRef(null)

  // Checagem da sessão: ao abrir, ao tentar de novo e ao voltar do cache do navegador. A
  // interface já foi esvaziada (status "loading") quando esta chamada sai.
  useEffect(() => {
    if (session.status !== 'loading') {
      return undefined
    }

    const controller = new AbortController()
    check.current = controller

    fetchSession(controller.signal).then(
      ({ staff, permissions }) =>
        setSession(ifStillLoading({ status: 'authenticated', staff, permissions, entry: null, welcomeOpen: false })),
      (error) => {
        if (error.name === 'AbortError') {
          return
        }
        // 401: sem sessão. Servidor inacessível: não dá para saber, e a tela oferece tentar de novo.
        setSession(ifStillLoading(error.code === 'UNAUTHENTICATED' ? ANONYMOUS : UNAVAILABLE))
      },
    )

    return () => controller.abort()
  }, [session.status])

  // Fim da sessão: troca a página só depois que as telas foram desmontadas.
  useEffect(() => {
    if (session.status === 'ended') {
      replaceLocation(session.to)
    }
  }, [session])

  const endSession = useCallback((reason) => {
    setSession((current) =>
      current.status === 'authenticated' ? { status: 'ended', to: loginUrl(reason) } : current,
    )
  }, [])

  // O 401 de qualquer chamada (apiClient) encerra a sessão local.
  useEffect(() => {
    setUnauthenticatedHandler(() => endSession('sessao'))

    return () => setUnauthenticatedHandler(null)
  }, [endSession])

  // Página restaurada do cache de voltar e avançar: esvazia a interface e reconfere a sessão.
  useEffect(() => {
    function onPageShow(event) {
      if (event.persisted) {
        setSession(LOADING)
      }
    }

    window.addEventListener('pageshow', onPageShow)

    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  // O login decide a sessão: a checagem inicial que ainda estiver pendente é abortada.
  const login = useCallback(async (credentials) => {
    check.current?.abort()

    try {
      const entry = await loginRequest(credentials)
      // As permissões vêm do /me: a resposta do login traz só o resumo da entrada.
      const { staff, permissions } = await fetchSession()
      setSession({ status: 'authenticated', staff, permissions, entry, welcomeOpen: true })
    } catch (error) {
      setSession(ifStillLoading(ANONYMOUS))
      throw error
    }
  }, [])

  // Só encerra a sessão local depois que o servidor confirma; sem conexão ela continua valendo.
  const logout = useCallback(async () => {
    await logoutRequest()
    setSession({ status: 'ended', to: loginUrl() })
  }, [])

  const dismissWelcome = useCallback(() => {
    setSession((current) => (current.status === 'authenticated' ? { ...current, welcomeOpen: false } : current))
  }, [])

  const retry = useCallback(() => setSession(LOADING), [])

  // A foto salva ou removida muda só a versão (o endereço da imagem): o avatar troca sem recarregar a página.
  const updatePhotoVersion = useCallback((photoVersion) => {
    setSession((current) =>
      current.status === 'authenticated' ? { ...current, staff: { ...current.staff, photoVersion } } : current,
    )
  }, [])

  const value = useMemo(() => {
    const authenticated = session.status === 'authenticated'

    return {
      status: session.status,
      staff: authenticated ? session.staff : null,
      permissions: authenticated ? session.permissions : [],
      welcome: authenticated && session.welcomeOpen ? session.entry : null,
      signedInWithRecoveryCode: authenticated && Boolean(session.entry?.usedRecoveryCode),
      login,
      logout,
      dismissWelcome,
      retry,
      updatePhotoVersion,
    }
  }, [session, login, logout, dismissWelcome, retry, updatePhotoVersion])

  if (session.status === 'ended') {
    return null
  }

  return <StaffAuthContext value={value}>{children}</StaffAuthContext>
}
