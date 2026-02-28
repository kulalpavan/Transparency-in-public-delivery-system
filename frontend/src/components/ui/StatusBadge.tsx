import { APPLICATION_STATUSES } from '@/lib/constants'

interface StatusBadgeProps {
  status: keyof typeof APPLICATION_STATUSES | string
  size?: 'sm' | 'md'
}

const STATUS_CLASSES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 border border-gray-300',
  submitted: 'bg-blue-50 text-blue-700 border border-blue-200',
  under_review: 'bg-amber-50 text-amber-700 border border-amber-200',
  pending_docs: 'bg-orange-50 text-orange-700 border border-orange-200',
  approved: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border border-red-200',
  escalated: 'bg-red-100 text-red-800 border border-red-300',
  disbursed: 'bg-primary/10 text-primary border border-primary/30',
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const label = APPLICATION_STATUSES[status as keyof typeof APPLICATION_STATUSES] ?? status
  const classes = STATUS_CLASSES[status] ?? 'bg-gray-100 text-gray-700 border border-gray-300'
  const sizeClass = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1'

  return (
    <span className={`inline-flex items-center rounded-full font-medium ${sizeClass} ${classes}`}>
      {label}
    </span>
  )
}
