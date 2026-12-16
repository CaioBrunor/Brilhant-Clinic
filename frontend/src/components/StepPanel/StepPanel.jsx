import { Check } from 'lucide-react'
import { useId } from 'react'
import { schedulingContent } from '../../content/scheduling.js'
import { GlowCard } from '../GlowCard/GlowCard.jsx'
import './StepPanel.css'

const { position, done: doneText } = schedulingContent.steps
const { complement } = schedulingContent.faceRegions

/**
 * Painel de um passo do agendamento, um cartão de vidro com o brilho que segue o ponteiro. O
 * número encoda uma sequência: o passo atual ganha um anel champanhe e o passo feito troca o
 * número por um check; o progresso também é dito em texto (oculto) no título.
 *
 * `state`: "todo" | "current" | "done" (onde o usuário está). `locked` é outra coisa: o passo
 * ainda não foi revelado. Travado, ele fica inerte (o Tab e o leitor de tela o ignoram) e só o
 * cabeçalho aparece, como mapa do caminho; sem `locked` (o primeiro passo) nunca trava.
 * `titleRef` entrega o `<h2>` (que aceita foco por código) a quem move o foco na revelação.
 * `meta`: texto de apoio no canto do cabeçalho (por exemplo, o dia escolhido).
 * `icon`: ícone no lugar do número, para um complemento de passo (o painel de região, que não é
 * um passo numerado); o texto oculto diz "complemento do passo 2 de 3". Sem `icon`, vale `number`.
 *
 * Atenção: não passe `ref` ao `GlowCard`. Ele espalha as props restantes depois do próprio
 * `ref` e, no React 19, `ref` é uma prop comum: passar um apagaria o rastreador do brilho.
 */
export function StepPanel({ number, icon: Icon, title, state, locked, titleRef, meta, className, children }) {
  const titleId = useId()

  return (
    <GlowCard
      as="section"
      className={['glass-card', 'patient-panel', 'step', className].filter(Boolean).join(' ')}
      data-step-state={state}
      data-locked={locked === undefined ? undefined : String(locked)}
      inert={locked || undefined}
      aria-labelledby={titleId}
    >
      <header className="step__header">
        <span className="step__badge" aria-hidden="true">
          {state === 'done' ? (
            <Check className="step__check" strokeWidth={2} />
          ) : Icon ? (
            <Icon className="step__check" strokeWidth={2} />
          ) : (
            number
          )}
        </span>
        <h2 id={titleId} ref={titleRef} className="step__title" tabIndex={-1}>
          {title}
          <span className="visually-hidden">
            {Icon ? complement : position(number)}
            {state === 'done' && doneText}
          </span>
        </h2>
        {meta && <span className="step__meta">{meta}</span>}
      </header>
      <div className="step__body">{children}</div>
    </GlowCard>
  )
}
