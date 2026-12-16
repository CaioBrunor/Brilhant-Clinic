import { Copy, Eye, EyeOff, Pencil, Power, PowerOff, Printer, ShieldCheck } from 'lucide-react'
import { anamnesisContent } from '../../content/anamnesis.js'
import { anamnesisPaths } from '../../content/navigation.js'
import { formatDayMonth } from '../../utils/clinicDate.js'
import { Button } from '../Button/Button.jsx'
import { TemplateStateChip } from '../TemplateStateChip/TemplateStateChip.jsx'
import './TemplateCard.css'

const content = anamnesisContent.list

// Os estados que o cartão mostra: o modelo pronto ainda não revisado é "Provisório", além de "Em uso" ou "Oculto".
function statesOf(template) {
  if (template.builtin) {
    return [...(template.provisional ? ['provisional'] : []), template.active ? 'active' : 'hidden']
  }

  return [template.active ? 'active' : 'inactive']
}

/**
 * Cartão de um modelo de anamnese na lista (docs/design-painel-administrativo.md, 19.5). Os prontos só se
 * veem, duplicam, imprimem em branco, ocultam (e, provisórios, se marcam como revisados); os próprios
 * também se editam e desativam. Cada botão leva o nome do modelo no rótulo falado ("Duplicar o modelo
 * Odontologia"). Não há "Excluir": as fichas já preenchidas dependem do modelo. `busy` desabilita os botões
 * enquanto uma ação deste modelo está em andamento; `offline` desabilita só os que gravam.
 */
export function TemplateCard({ template, busy, offline, onDuplicate, onToggle, onReview }) {
  const label = (verb) => content.labelFor(verb, template.title)
  const writeOff = busy || offline
  const toggleLabels = template.builtin
    ? template.active
      ? [content.actions.hide, EyeOff]
      : [content.actions.show, Eye]
    : template.active
      ? [content.actions.deactivate, PowerOff]
      : [content.actions.activate, Power]
  const [toggleText, ToggleIcon] = toggleLabels

  return (
    <li className="template-card">
      <div className="template-card__head">
        <h3 className="template-card__title">{template.title}</h3>
        <div className="template-card__states">
          {statesOf(template).map((state) => (
            <TemplateStateChip key={state} state={state} />
          ))}
        </div>
      </div>

      <p className="template-card__meta">
        {template.builtin || !template.updatedAt
          ? anamnesisContent.questionCount(template.questionCount ?? 0)
          : content.updatedAt(template.questionCount ?? 0, formatDayMonth(template.updatedAt.slice(0, 10)))}
      </p>

      <div className="template-card__actions">
        {template.builtin ? (
          <Button to={anamnesisPaths.template(template.id)} aria-label={content.viewLabel(template.title)}>
            {content.actions.view}
          </Button>
        ) : (
          <Button to={anamnesisPaths.template(template.id)} icon={Pencil} aria-label={label(content.actions.edit)}>
            {content.actions.edit}
          </Button>
        )}
        <Button icon={Copy} disabled={writeOff} aria-label={label(content.actions.duplicate)} onClick={() => onDuplicate(template)}>
          {content.actions.duplicate}
        </Button>
        <Button to={anamnesisPaths.printTemplate(template.id)} icon={Printer} aria-label={label(content.actions.printBlank)}>
          {content.actions.printBlank}
        </Button>
        {template.builtin && template.provisional && (
          <Button icon={ShieldCheck} disabled={writeOff} aria-label={content.reviewLabel(template.title)} onClick={() => onReview(template)}>
            {content.actions.review}
          </Button>
        )}
        <Button variant="ghost" icon={ToggleIcon} disabled={writeOff} aria-label={label(toggleText)} onClick={() => onToggle(template)}>
          {toggleText}
        </Button>
      </div>
    </li>
  )
}
