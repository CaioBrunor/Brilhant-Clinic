// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appointment } from '../test/agenda.jsx'
import { useAppointmentSheet } from './useAppointmentSheet.js'

afterEach(cleanup)

describe('useAppointmentSheet: produtos que acabaram com a consulta', () => {
  const alerts = [{ itemId: 'i1', name: 'Ácido hialurônico', unit: 'frasco', quantity: 0, shortfall: 0 }]

  it('a ação que concluiu a consulta leva os alertas ao aviso da folha', () => {
    const onChanged = vi.fn()
    const { result } = renderHook(() => useAppointmentSheet({ role: 'RECEPTION', onChanged }))
    const done = appointment({ status: 'COMPLETED', allowedActions: [], stockAlerts: alerts })

    act(() => result.current.open(appointment({ status: 'CONFIRMED' })))
    act(() => result.current.onDone(done, 'complete'))

    expect(result.current.sheet.notice).toMatchObject({ tone: 'success', stockAlerts: alerts })
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('sem alertas, o aviso é o de hoje', () => {
    const { result } = renderHook(() => useAppointmentSheet({ role: 'RECEPTION' }))

    act(() => result.current.open(appointment({ status: 'CONFIRMED' })))
    act(() => result.current.onDone(appointment({ status: 'COMPLETED', allowedActions: [] }), 'complete'))

    expect(result.current.sheet.notice.stockAlerts).toBeUndefined()
  })
})
