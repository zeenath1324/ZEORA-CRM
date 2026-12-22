import type { LucideIcon } from 'lucide-react';

export function StatCard({
  label,
  value,
  meta,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  meta?: string;
  icon: LucideIcon;
  accent?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
}) {
  const accentMap = {
    primary: 'text-[#635BFF] dark:text-indigo-400',
    secondary: 'text-[#2878F0] dark:text-blue-400',
    success: 'text-[#16A36A] dark:text-emerald-400',
    warning: 'text-[#C27803] dark:text-amber-400',
    danger: 'text-[#E65353] dark:text-rose-400',
  };

  return (
    <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 flex flex-col justify-between gap-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{label}</span>
        <Icon className={`w-4 h-4 shrink-0 ${accent ? accentMap[accent] : 'text-slate-400 dark:text-slate-500'}`} />
      </div>
      <div>
        <div className="font-mono text-2xl font-semibold tracking-tight text-[#172033] dark:text-white tabular-nums truncate">
          {value}
        </div>
        {meta && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate tabular-nums">{meta}</p>
        )}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-[#172033] dark:text-white">{title}</h1>
        {description && (
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-16 px-6 text-center bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl">
      <h3 className="text-base font-semibold text-[#172033] dark:text-white">{title}</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
      <div className="h-10 bg-slate-50 dark:bg-slate-900/50 border-b border-[#E8EAF0] dark:border-[#232C46]" />
      <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-4 py-3.5 flex items-center gap-4">
            <div className="h-4 w-1/4 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="h-4 w-1/5 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="h-4 w-1/6 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="h-4 flex-1 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
