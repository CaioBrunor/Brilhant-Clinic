import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { startSetup } from '../services/adminApi.js'

// O convite vai no fragmento (#convite=...): o navegador não o envia ao servidor nem no Referer.
// 32 bytes em base64url dão 43 caracteres; a faixa larga tolera uma mudança de tamanho.
const INVITE_FRAGMENT = /^#convite=([A-Za-z0-9_-]{16,128})$/

const LOADING = { status: 'loading' }

/**
 * Lê o convite do fragmento, apaga-o da barra de endereço e confere no servidor (`setup/start`).
 * O servidor gera um segredo de autenticador novo a CADA chamada: por isso ela sai uma vez só
 * (a trava por `useRef` vale também no modo estrito do React, que roda os efeitos duas vezes).
 * `tryAgain` repete a chamada com o mesmo convite (falha de rede). O convite fica só em memória.
 */
export function useSetupInvite() {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [state, setState] = useState(LOADING)
  const [token, setToken] = useState(null)
  const tokenRef = useRef(null)
  const started = useRef(false)

  const start = useCallback(async () => {
    setState(LOADING)

    try {
      setState({ status: 'ready', invite: await startSetup(tokenRef.current) })
    } catch (error) {
      setState(
        error.code === 'INVALID_SETUP_TOKEN'
          ? { status: 'invalid' }
          : { status: 'error', error },
      )
    }
  }, [])

  useEffect(() => {
    if (started.current) {
      return
    }

    started.current = true
    tokenRef.current = INVITE_FRAGMENT.exec(hash)?.[1] ?? null
    setToken(tokenRef.current)

    if (hash) {
      navigate({ hash: '' }, { replace: true })
    }

    if (tokenRef.current) {
      start()
    } else {
      setState({ status: 'invalid' })
    }
  }, [hash, navigate, start])

  const markInvalid = useCallback(() => setState({ status: 'invalid' }), [])

  return { ...state, token, tryAgain: start, markInvalid }
}
