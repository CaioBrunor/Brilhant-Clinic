import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/*
 * Varredura estática do código da anamnese (revisão de segurança, docs/painel-administrativo.md, 17.5): a ficha
 * é dado de saúde. Nenhuma pergunta, opção, título ou resposta pode virar HTML, e nada fica no armazenamento do
 * navegador. É a rede de segurança contra uma edição futura que quebre isso sem querer.
 */
const src = fileURLToPath(new URL('../../', import.meta.url))
const FOLDERS = [
  'pages/Anamnesis',
  'components/AnamnesisAnswers',
  'components/AnamnesisForm',
  'components/AnamnesisPaper',
  'components/AnamnesisQuestion',
  'components/AppointmentAnamnesis',
  'components/IdleGate',
  'components/PrintSheet',
  'components/QuestionBlock',
  'components/TemplateCard',
  'components/TemplateStateChip',
]
const FILES = ['services/anamnesisApi.js', 'hooks/useIdleExpiry.js', 'hooks/useSessionRenewal.js', 'utils/anamnesisAnswers.js', 'utils/anamnesisTemplate.js']

function listSources(path) {
  const full = join(src, path)

  return statSync(full).isDirectory()
    ? readdirSync(full).flatMap((name) => listSources(join(path, name)))
    : /\.(jsx?|css)$/.test(path) && !/\.test\.jsx?$/.test(path)
      ? [path]
      : []
}

const files = [...FOLDERS.flatMap(listSources), ...FILES]
// Os comentários explicam justamente o que NÃO se faz ("nada em localStorage"): só o código conta.
const code = (path) =>
  readFileSync(join(src, path), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')

describe('código da anamnese: varredura estática', () => {
  it('encontra os arquivos (a varredura não passa por estar vazia)', () => {
    expect(files.length).toBeGreaterThan(30)
  })

  it.each([
    ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML/],
    ['innerHTML ou outerHTML', /\b(inner|outer)HTML\b/],
    ['insertAdjacentHTML ou document.write', /insertAdjacentHTML|document\.write/],
    ['localStorage', /localStorage/],
    ['sessionStorage', /sessionStorage/],
    ['IndexedDB ou Cache API', /indexedDB|caches\.(open|match)/],
    ['console.*', /console\./],
  ])('nenhum arquivo usa %s', (_name, pattern) => {
    const offenders = files.filter((path) => pattern.test(code(path)))

    expect(offenders).toEqual([])
  })

  it('todo campo de texto da ficha e do editor desliga o corretor e o preenchimento automático', () => {
    for (const path of ['components/AnamnesisQuestion/AnamnesisQuestion.jsx', 'components/QuestionBlock/QuestionBlock.jsx']) {
      expect(code(path), path).toMatch(/autoComplete: 'off'/)
      expect(code(path), path).toMatch(/spellCheck: false/)
    }
  })
})
