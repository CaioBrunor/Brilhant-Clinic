import {
  Banknote,
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  ChartNoAxesCombined,
  CircleUser,
  Gauge,
  Inbox,
  Package,
  ScrollText,
  Settings,
  Users,
} from 'lucide-react'

/* Um ícone por destino (docs/design-painel-administrativo.md, 5.2). */
export const navigationIcons = {
  agenda: CalendarDays,
  requests: Inbox,
  newAppointment: CalendarPlus,
  blocks: CalendarOff,
  indicators: Gauge,
  stock: Package,
  sales: ChartNoAxesCombined,
  finance: Banknote,
  team: Users,
  settings: Settings,
  audit: ScrollText,
  account: CircleUser,
}
