import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { authContent } from '../../content/auth.js'
import { TextField } from '../TextField/TextField.jsx'
import './PasswordField.css'

/** Campo de senha com botão para mostrar ou ocultar o texto. Aceita as props do TextField. */
export function PasswordField(props) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      action={
        <button
          className="password-field__toggle"
          type="button"
          onClick={() => setVisible((current) => !current)}
        >
          <Icon aria-hidden="true" strokeWidth={1.5} />
          <span className="visually-hidden">{visible ? authContent.hide : authContent.show}</span>
        </button>
      }
    />
  )
}
