import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import './styles/index.css'
import { StaffAuthProvider } from './contexts/StaffAuthContext.jsx'
import { router } from './routes/router.jsx'
import { followSystem } from './utils/theme.js'

// Sem escolha guardada, o tema acompanha o aparelho enquanto o painel está aberto (vale até fechar a aba).
followSystem()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StaffAuthProvider>
      <RouterProvider router={router} />
    </StaffAuthProvider>
  </StrictMode>,
)
