import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { fieldContent } from '../../content/fields.js'
import { Button } from '../Button/Button.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './PasswordField.css'

/**
 * Campo de senha com o botão "Mostrar senha" dentro da caixa (docs/design-painel-administrativo.md,
 * 6.3). O nome do botão é fixo e o estado vai em aria-pressed. Aceita as props do TextField.
 */
export function PasswordField(props) {
  const [visible, setVisible] = useState(false)

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      action={
        <Button
          variant="icon"
          className="password-field__toggle"
          icon={visible ? EyeOff : Eye}
          aria-label={fieldContent.showPassword}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        />
      }
    />
  )
}
