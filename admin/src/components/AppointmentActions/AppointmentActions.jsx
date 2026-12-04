import { useRef, useState } from 'react'
import { incomeContent } from '../../content/finance.js'
import { useLazyDialog } from '../../hooks/useLazyDialog.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { incomeMode, orderActions, resolveAction, visibleActions } from '../../utils/appointmentActions.js'
import { loadIncomeDialog as importIncomeDialog, pickIncomeDialog } from '../../utils/lazyDialogs.js'
import { ActionDialog } from '../ActionDialog/ActionDialog.jsx'
import { Button } from '../Button/Button.jsx'
import { OpenFailure } from '../OpenFailure/OpenFailure.jsx'
import './AppointmentActions.css'

// O botão do valor muda com o momento: concluir a consulta (principal) ou informar o valor depois.
function incomeButton(appointment) {
  return incomeMode(appointment) === 'conclude'
    ? { label: incomeContent.actions.conclude, variant: 'primary' }
    : { label: incomeContent.actions.correct, variant: 'secondary' }
}

/**
 * Botões das ações de uma consulta, vindos de `allowedActions` (calculado no servidor a partir
 * do perfil, do estado e do relógio). O que não é permitido NÃO aparece: nem desabilitado. A API
 * confere tudo de novo em cada rota, então esconder um botão não é o controle de acesso.
 *
 * - `only`: limita a um conjunto (o cartão de Pedidos mostra só as ações do grupo).
 * - Cada botão abre o diálogo da ação (`ActionDialog`); sem conexão, ficam desabilitados.
 * - `onDone(consultaAtualizada, ação)` quando a API aceitou; `onConflict()` quando a consulta mudou.
 *
 * Dinheiro: o diálogo de valor é baixado ao clicar (o botão mostra "Abrindo…" enquanto isso; se o
 * download falhar, um aviso local oferece "Tentar de novo", sem derrubar a Agenda). `loadIncomeDialog`
 * troca o carregador (os testes usam). Só a proprietária tem `reportIncome`. Para ela, "Marcar como realizada" abre o
 * diálogo de valor (`IncomeDialog`) e uma consulta já realizada ganha "Informar valor". Para a
 * recepção, `reportIncome` nunca vira botão nem diálogo, ainda que a lista o traga.
 */
export function AppointmentActions({
  appointment,
  staffRole,
  only,
  onDone,
  onConflict,
  loadIncomeDialog = importIncomeDialog,
}) {
  const online = useOnlineStatus()
  const [chosen, setChosen] = useState(null)
  // O diálogo de valor é baixado ao clicar (ou antes, no ponteiro e no foco sobre o botão).
  const income = useLazyDialog(loadIncomeDialog, pickIncomeDialog)
  const incomeButtonRef = useRef(null)
  const visible = visibleActions(appointment.allowedActions, staffRole)
  // "Concluir com valor" ocupa o lugar do `complete` nas listas de contexto (cartão de Pedidos).
  const allowed = only
    ? visible.filter((action) => only.includes(action) || (action === 'reportIncome' && only.includes('complete')))
    : visible
  const actions = orderActions(allowed)

  if (actions.length === 0) {
    return null
  }

  function finish(updated, action) {
    setChosen(null)
    onDone(updated, action)
  }

  function conflict() {
    setChosen(null)
    onConflict()
  }

  async function openIncomeDialog() {
    if (await income.load()) {
      // O botão ficou desabilitado durante o download e perdeu o foco: volta a ele antes de abrir, para o
      // diálogo devolvê-lo ao botão ao fechar.
      incomeButtonRef.current?.focus()
      setChosen('reportIncome')
    }
  }

  function closeIncomeDialog() {
    setChosen(null)
    incomeButtonRef.current?.focus()
  }

  return (
    <>
      <div className="appointment-actions">
        {actions.map((action) => {
          if (action === 'reportIncome') {
            const content = incomeButton(appointment)

            return (
              <Button
                key={action}
                ref={incomeButtonRef}
                variant={content.variant}
                disabled={!online}
                busy={income.status === 'loading'}
                busyLabel={incomeContent.opening}
                onClick={openIncomeDialog}
                onPointerEnter={income.preload}
                onFocus={income.preload}
              >
                {content.label}
              </Button>
            )
          }

          const content = resolveAction(action, staffRole)

          return (
            <Button key={action} variant={content.variant} disabled={!online} onClick={() => setChosen(action)}>
              {content.label}
            </Button>
          )
        })}
      </div>

      {income.status === 'failed' && <OpenFailure onRetry={openIncomeDialog} />}

      {chosen === 'reportIncome' && income.Dialog && (
        <income.Dialog
          appointment={appointment}
          mode={incomeMode(appointment)}
          onClose={closeIncomeDialog}
          onDone={finish}
          onConflict={conflict}
        />
      )}

      {chosen && chosen !== 'reportIncome' && (
        <ActionDialog
          action={chosen}
          appointment={appointment}
          staffRole={staffRole}
          onClose={() => setChosen(null)}
          onDone={(updated) => finish(updated, chosen)}
          onConflict={conflict}
        />
      )}
    </>
  )
}
