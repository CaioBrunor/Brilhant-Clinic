import { Outlet } from 'react-router'
import { useStaffAuth } from '../contexts/useStaffAuth.js'
import { ForbiddenPage } from '../pages/Forbidden/ForbiddenPage.jsx'
import { hasPermission } from '../utils/permissions.js'

/**
 * Guarda de permissão por rota. Sem a permissão, mostra "Sem permissão" e não renderiza a tela
 * (então nada é pedido à API). É só conveniência de navegação: cada rota da API confere a
 * permissão de novo.
 */
export function RequirePermission({ permission }) {
  const { permissions } = useStaffAuth()

  return hasPermission(permissions, permission) ? <Outlet /> : <ForbiddenPage />
}
