import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { auditContent } from '../../content/audit.js'
import { auditPeriodSchema } from '../../utils/auditSchemas.js'
import { Button } from '../Button/Button.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './AuditFilter.css'

const content = auditContent.filter

/**
 * Filtro de período da Auditoria (docs/design-painel-administrativo.md, 7.13): De, Até e "Filtrar".
 * Só aplica quando a pessoa pede (não a cada tecla). `period` é o período em uso ({ from, to }, em
 * "AAAA-MM-DD"); `onFilter(period)` recebe o novo, já conferido.
 */
export function AuditFilter({ period, onFilter }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(auditPeriodSchema), defaultValues: period })

  return (
    <form className="audit-filter" noValidate aria-label={content.legend} onSubmit={handleSubmit(onFilter)}>
      <TextField label={content.from} type="date" autoComplete="off" error={errors.from?.message} {...register('from')} />
      <TextField label={content.to} type="date" autoComplete="off" error={errors.to?.message} {...register('to')} />
      <Button type="submit">{content.submit}</Button>
    </form>
  )
}
