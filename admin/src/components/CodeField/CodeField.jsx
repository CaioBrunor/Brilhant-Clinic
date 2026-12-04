import { applyMask, recoveryMask, totpMask } from '../../utils/inputMask.js'
import { TextField } from '../TextField/TextField.jsx'
import './CodeField.css'

/**
 * Campo do código de 6 dígitos do app autenticador (docs/design-painel-administrativo.md, 6.3):
 * UM <input>, não seis caixas, para colar e leitores de tela funcionarem. `variant="recovery"`
 * serve o código de recuperação. Quem digita só põe os caracteres: o campo mostra "123 456" (app) ou
 * "ABCDE-FGHJK" (recuperação) e limita o tamanho; por isso não há `maxLength` nem `pattern`, que
 * recusariam o espaço e o hífen e cortariam um código colado. A validação no envio (authSchemas)
 * tira esses separadores. Aceita as props do TextField.
 */
export function CodeField({ variant = 'totp', onChange, ...props }) {
  const recovery = variant === 'recovery'
  const mask = recovery ? recoveryMask : totpMask

  // A máscara roda antes do onChange do formulário, que passa a ler o valor já formatado.
  function handleChange(event) {
    applyMask(mask, event)
    onChange?.(event)
  }

  return (
    <TextField
      {...props}
      onChange={handleChange}
      className={recovery ? 'code-field code-field--recovery' : 'code-field'}
      type="text"
      inputMode={recovery ? undefined : 'numeric'}
      autoComplete={recovery ? 'off' : 'one-time-code'}
      autoCapitalize={recovery ? 'characters' : undefined}
      autoCorrect={recovery ? 'off' : undefined}
      spellCheck={false}
    />
  )
}
