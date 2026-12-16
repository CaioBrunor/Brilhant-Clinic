/*
 * Carregadores dos diálogos que trazem o zod e o React Hook Form (cerca de 35 KB gzip). Ficam fora da
 * carga da Agenda e do Financeiro: o pacote só é baixado quando a pessoa abre o diálogo (ou quando o
 * navegador está ocioso, depois da tela pronta: `usePreloadWhenIdle`). Cada chamada refaz o `import()`,
 * então uma nova tentativa baixa de novo (um `lazy` do React guardaria a promessa rejeitada).
 */
export const loadIncomeDialog = () => import('../components/IncomeDialog/IncomeDialog.jsx')
export const pickIncomeDialog = (module) => module.IncomeDialog

export const loadEntryForm = () => import('../components/EntryForm/EntryForm.jsx')
export const pickEntryForm = (module) => module.EntryForm

export const loadFixedExpenseForm = () => import('../components/FixedExpenseForm/FixedExpenseForm.jsx')
export const pickFixedExpenseForm = (module) => module.FixedExpenseForm
