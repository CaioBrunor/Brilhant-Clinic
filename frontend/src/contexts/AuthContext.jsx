import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchCurrentUser, loginRequest, logoutRequest } from '../services/authApi.js'
import { AuthContext } from './authContext.js'

const LOADING = { status: 'loading', user: null }
const ANONYMOUS = { status: 'anonymous', user: null }

// O resultado do /me inicial só vale enquanto nada mais decidiu a sessão.
const ifStillLoading = (next) => (current) => (current.status === 'loading' ? next : current)

/**
 * Sessão do paciente. O usuário vive só aqui, em memória: o cookie HttpOnly guarda a sessão
 * e nada vai para localStorage ou sessionStorage. Ao abrir o app, o /api/auth/me restaura
 * a sessão.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(LOADING)
  const initialCheck = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    initialCheck.current = controller

    fetchCurrentUser(controller.signal).then(
      (user) => setSession(ifStillLoading({ status: 'authenticated', user })),
      (error) => {
        if (error.name !== 'AbortError') {
          // 401 (sem sessão) ou servidor inacessível: sem como confirmar a sessão, a pessoa
          // segue como anônima e entra de novo se precisar.
          setSession(ifStillLoading(ANONYMOUS))
        }
      },
    )

    return () => controller.abort()
  }, [])

  // Login e logout decidem a sessão: o /me inicial que ainda estiver pendente é abortado e,
  // se a resposta chegar mesmo assim, ifStillLoading a descarta. Se a ação falhar com o /me
  // abortado, a sessão não pode ficar "carregando" para sempre: passa a anônima.
  const login = useCallback(async (credentials) => {
    initialCheck.current?.abort()

    try {
      const user = await loginRequest(credentials)
      setSession({ status: 'authenticated', user })
    } catch (error) {
      setSession(ifStillLoading(ANONYMOUS))
      throw error
    }
  }, [])

  // Só limpa a sessão local depois que o servidor confirma; sem conexão ela continua valendo lá.
  // `afterConfirm` roda entre a confirmação e a limpeza: quem sai da área protegida navega
  // ali, para que as rotas protegidas não redirecionem ao login antes da navegação terminar.
  const logout = useCallback(async ({ afterConfirm } = {}) => {
    initialCheck.current?.abort()

    try {
      await logoutRequest()
    } catch (error) {
      setSession(ifStillLoading(ANONYMOUS))
      throw error
    }

    await afterConfirm?.()
    setSession(ANONYMOUS)
  }, [])

  // Depois de editar o perfil, o usuário da sessão passa a refletir os dados novos.
  const updateUser = useCallback((user) => {
    setSession((current) => (current.status === 'authenticated' ? { ...current, user } : current))
  }, [])

  // A API respondeu 401 no meio do uso (sessão expirada ou encerrada em outro lugar): a sessão
  // local acaba e as rotas protegidas levam ao login, com o caminho de volta.
  const expireSession = useCallback(() => {
    initialCheck.current?.abort()
    setSession(ANONYMOUS)
  }, [])

  const value = useMemo(
    () => ({ ...session, login, logout, updateUser, expireSession }),
    [session, login, logout, updateUser, expireSession],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
