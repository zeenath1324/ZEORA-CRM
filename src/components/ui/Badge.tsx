const STATUS_TEXT_MAP: Record<string, string> = {
  // Positive
  Qualified: 'text-[#16A36A] dark:text-emerald-400',
  Converted: 'text-[#635BFF] dark:text-indigo-400',
  Customer: 'text-[#16A36A] dark:text-emerald-400',
  Active: 'text-[#16A36A] dark:text-emerald-400',
  'Closed Won': 'text-[#16A36A] dark:text-emerald-400',
  Won: 'text-[#16A36A] dark:text-emerald-400',
  Completed: 'text-[#16A36A] dark:text-emerald-400',
  Resolved: 'text-[#16A36A] dark:text-emerald-400',
  Success: 'text-[#16A36A] dark:text-emerald-400',

  // In-progress / Blue / Indigo
  Contacted: 'text-[#2878F0] dark:text-blue-400',
  Discovery: 'text-[#2878F0] dark:text-blue-400',
  Proposal: 'text-[#635BFF] dark:text-indigo-400',
  Negotiation: 'text-[#D97706] dark:text-amber-400',
  'In Progress': 'text-[#2878F0] dark:text-blue-400',
  Scheduled: 'text-[#2878F0] dark:text-blue-400',
  Open: 'text-[#2878F0] dark:text-blue-400',
  New: 'text-[#635BFF] dark:text-indigo-400',
  Prospect: 'text-[#2878F0] dark:text-blue-400',
  Planning: 'text-[#2878F0] dark:text-blue-400',

  // Warning
  Pending: 'text-[#C27803] dark:text-amber-400',
  'On Hold': 'text-[#C27803] dark:text-amber-400',
  Waiting: 'text-[#C27803] dark:text-amber-400',
  Paused: 'text-[#C27803] dark:text-amber-400',
  Medium: 'text-[#C27803] dark:text-amber-400',
  High: 'text-[#D95A2B] dark:text-orange-400',
  Skipped: 'text-[#C27803] dark:text-amber-400',

  // Danger
  Urgent: 'text-[#E65353] dark:text-rose-400',
  Overdue: 'text-[#E65353] dark:text-rose-400',
  'Closed Lost': 'text-[#E65353] dark:text-rose-400',
  Lost: 'text-[#E65353] dark:text-rose-400',
  Unqualified: 'text-slate-500 dark:text-slate-400',
  Cancelled: 'text-slate-500 dark:text-slate-400',
  Error: 'text-[#E65353] dark:text-rose-400',

  // Neutral
  Draft: 'text-slate-500 dark:text-slate-400',
  Inactive: 'text-slate-500 dark:text-slate-400',
  Closed: 'text-slate-500 dark:text-slate-400',
  Low: 'text-slate-500 dark:text-slate-400',
  Qualification: 'text-slate-600 dark:text-slate-300',
};

export function StatusText({ label }: { label?: string }) {
  const safe = label || '—';
  const color = STATUS_TEXT_MAP[safe] || 'text-slate-600 dark:text-slate-300';
  return <span className={`text-xs font-semibold whitespace-nowrap ${color}`}>{safe}</span>;
}

export function DemoMarker({ isDemo }: { isDemo?: boolean }) {
  if (!isDemo) return null;
  return (
    <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 ml-1.5 whitespace-nowrap">
      · Demo
    </span>
  );
}
