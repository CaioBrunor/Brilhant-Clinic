import { stockContent } from '../../content/stock.js'
import { perAppointmentMask, applyMask } from '../../utils/inputMask.js'
import { formatQuantity } from '../../utils/stock.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { Skeleton } from '../Skeleton/Skeleton.jsx'
import { SwitchField } from '../SwitchField/SwitchField.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './StockUsageFields.css'

const content = stockContent.usageFields

// "frasco(s)" depois do campo: a unidade do produto, no plural.
const unitSuffix = (unit) => formatQuantity(2, unit).replace(/^2 /, '')

/**
 * "Usado nos procedimentos" (docs/design-painel-administrativo.md, 7.9.2): um grupo (`fieldset`) com uma linha
 * por procedimento ativo. Cada linha é um `SwitchField` com o nome do procedimento e, ligada, o campo
 * "Quantidade usada por atendimento: {procedimento}" (de 1 a 999; o número digitado fica guardado enquanto
 * a linha está desligada). `services` é a lista de `GET /services` (o que a tela chama), `status` o
 * estado da carga, `rows` a escolha atual (`{ idDoProcedimento: { on, per } }`), `errors` as mensagens por
 * linha e `unit` a unidade do produto (o sufixo do campo). `onChange(id, mudança)` troca uma linha.
 */
export function StockUsageFields({ services, status, rows, errors, unit, disabled, onChange, onRetry }) {
  return (
    <fieldset className="stock-usage" disabled={disabled}>
      <legend className="stock-usage__legend">{content.legend}</legend>
      <p className="stock-usage__hint">{content.hint}</p>

      {status === 'loading' && (
        <div className="stock-usage__loading" aria-busy="true">
          <output className="visually-hidden">{content.loading}</output>
          <Skeleton size="long" />
          <Skeleton />
        </div>
      )}

      {status === 'error' && (
        <div className="stock-usage__error">
          <Notice tone="error">{content.loadFailed}</Notice>
          <Button onClick={onRetry}>{content.retry}</Button>
        </div>
      )}

      {status === 'ready' && services.length === 0 && <p className="stock-usage__hint">{content.none}</p>}

      {status === 'ready' &&
        services.map((service) => {
          const row = rows[service.id] ?? { on: false, per: '1' }

          return (
            <div key={service.id} className="stock-usage__row">
              <SwitchField
                label={service.name}
                checked={row.on}
                onChange={(event) => onChange(service.id, { on: event.target.checked })}
              />
              {row.on && (
                <div className="stock-usage__quantity">
                  <TextField
                    label={content.perAppointment(service.name)}
                    inputMode="numeric"
                    autoComplete="off"
                    value={row.per}
                    error={errors[service.id]}
                    onChange={(event) => {
                      applyMask(perAppointmentMask, event)
                      onChange(service.id, { per: event.target.value })
                    }}
                    action={
                      <span className="stock-usage__suffix" aria-hidden="true">
                        {unitSuffix(unit)}
                      </span>
                    }
                  />
                </div>
              )}
            </div>
          )
        })}
    </fieldset>
  )
}
