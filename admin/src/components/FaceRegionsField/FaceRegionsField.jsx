import { useWatch } from 'react-hook-form'
import { faceRegionCatalog, settingsContent } from '../../content/settings.js'
import { MoneyField } from '../MoneyField/MoneyField.jsx'
import { SwitchField } from '../SwitchField/SwitchField.jsx'
import './FaceRegionsField.css'

const content = settingsContent.form.regions

/**
 * As 11 regiões do rosto de um procedimento (docs/design-painel-administrativo.md, 19.4), na ordem fixa
 * do catálogo: um interruptor por região e, ligada, o campo de preço logo abaixo (vazio = "a confirmar
 * com a clínica"). Desligada, o campo some mas o valor digitado fica guardado no formulário e volta se a
 * região religar. Vive dentro de um formulário do React Hook Form: `register`, `control` e `errors` vêm dele.
 */
export function FaceRegionsField({ register, control, errors }) {
  const regions = useWatch({ control, name: 'regions' })
  const enabledCount = faceRegionCatalog.filter(({ key }) => regions?.[key]?.enabled).length

  return (
    <section className="face-regions-field" aria-labelledby="face-regions-title">
      <h3 id="face-regions-title" className="face-regions-field__title">
        {content.title}
      </h3>
      <p className="face-regions-field__help">{content.help}</p>
      <output className="face-regions-field__counter">{content.counter(enabledCount, faceRegionCatalog.length)}</output>

      <ul className="face-regions-field__list" role="list">
        {faceRegionCatalog.map(({ key, label, hint }) => (
          <li key={key} className="face-regions-field__item">
            <SwitchField label={label} hint={hint} stateLabels={content.stateLabels} {...register(`regions.${key}.enabled`)} />
            {regions?.[key]?.enabled && (
              <MoneyField
                label={content.priceOf(label)}
                hint={null}
                error={errors.regions?.[key]?.price?.message}
                {...register(`regions.${key}.price`)}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
