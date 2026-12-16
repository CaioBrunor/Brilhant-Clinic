import { PERMISSION_KEYS } from '../content/permissions.js'

/*
 * Regras das permissões por pessoa que a folha aplica (docs/painel-administrativo.md, 17.2). A API
 * confere de novo e é a que vale: aqui é só para a folha não montar um pedido que ela recusaria.
 * "Preencher anamnese" só vale com "Ver anamneses preenchidas" ligado.
 */
const VIEW = 'anamnesis.view'
const FILL = 'anamnesis.fill'

/** O conjunto na ordem fixa da lista de permissões (a ordem do envio não depende da ordem dos cliques). */
export const orderedPermissions = (granted) => PERMISSION_KEYS.filter((key) => granted.has(key))

export const samePermissions = (a, b) => a.size === b.size && [...a].every((key) => b.has(key))

/**
 * Liga ou desliga uma permissão. Desligar "Ver" desliga "Preencher" junto (`alsoTurnedOff` = true, para a
 * tela avisar). Devolve um conjunto novo.
 */
export function togglePermission(granted, key) {
  const next = new Set(granted)

  if (next.has(key)) {
    next.delete(key)
    const alsoTurnedOff = key === VIEW && next.delete(FILL)

    return { next, alsoTurnedOff }
  }

  next.add(key)

  return { next, alsoTurnedOff: false }
}
