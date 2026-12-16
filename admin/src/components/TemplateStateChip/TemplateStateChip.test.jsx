// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TemplateStateChip } from './TemplateStateChip.jsx'

afterEach(cleanup)

describe('TemplateStateChip', () => {
  it.each([
    ['provisional', 'Provisório'],
    ['active', 'Em uso'],
    ['hidden', 'Oculto'],
    ['inactive', 'Desativado'],
  ])('%s diz "%s" por texto', (state, text) => {
    render(<TemplateStateChip state={state} />)

    expect(screen.getByText(text)).toBeTruthy()
  })
})
