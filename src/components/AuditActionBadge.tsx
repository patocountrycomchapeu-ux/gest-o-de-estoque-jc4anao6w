import { AuditActionType, AuditLog } from '@/types'
import { Badge } from '@/components/ui/badge'
import {
  Package,
  Pencil,
  ArchiveX,
  ArrowRightLeft,
  Boxes,
  Wrench,
  CheckSquare,
  LogIn,
  ImageOff,
  type LucideIcon,
} from 'lucide-react'
import { AUDIT_ACTION_LABELS } from '@/lib/audit'

const ACTION_STYLES: Record<
  AuditActionType,
  { icon: LucideIcon; badgeClass: string; iconClass: string }
> = {
  criacao: {
    icon: Package,
    badgeClass:
      'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-900',
    iconClass: 'text-blue-600 dark:text-blue-400',
  },
  edicao: {
    icon: Pencil,
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900',
    iconClass: 'text-amber-600 dark:text-amber-400',
  },
  exclusao: {
    icon: ArchiveX,
    badgeClass:
      'bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-900',
    iconClass: 'text-red-600 dark:text-red-400',
  },
  transferencia: {
    icon: ArrowRightLeft,
    badgeClass:
      'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-900',
    iconClass: 'text-purple-600 dark:text-purple-400',
  },
  movimentacao: {
    icon: Boxes,
    badgeClass:
      'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-900',
    iconClass: 'text-cyan-600 dark:text-cyan-400',
  },
  reparo: {
    icon: Wrench,
    badgeClass:
      'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-900',
    iconClass: 'text-orange-600 dark:text-orange-400',
  },
  auditoria: {
    icon: CheckSquare,
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
  },
  login: {
    icon: LogIn,
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    iconClass: 'text-slate-600 dark:text-slate-400',
  },
  retencao: {
    icon: ImageOff,
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    iconClass: 'text-slate-600 dark:text-slate-400',
  },
}

export function AuditActionBadge({ type }: { type: AuditActionType }) {
  const style = ACTION_STYLES[type] ?? ACTION_STYLES.edicao
  const Icon = style.icon
  return (
    <Badge variant="outline" className={`gap-1 whitespace-nowrap ${style.badgeClass}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {AUDIT_ACTION_LABELS[type]}
    </Badge>
  )
}

export function AuditActionIcon({ type }: { type: AuditActionType }) {
  const style = ACTION_STYLES[type] ?? ACTION_STYLES.edicao
  const Icon = style.icon
  return <Icon className={`h-4 w-4 shrink-0 ${style.iconClass}`} aria-hidden="true" />
}
