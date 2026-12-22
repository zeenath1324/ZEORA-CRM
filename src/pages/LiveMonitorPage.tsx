import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Activity,
  AlertCircle,
  Bell,
  Briefcase,
  CheckSquare,
  FolderKanban,
  LifeBuoy,
  Radio,
  RefreshCw,
  Trash2,
  TrendingUp,
  UserCheck,
  UsersRound,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusText } from '../components/ui/Badge';
import { PageHeader, StatCard } from '../components/ui/StatCard';
import { useCrmData } from '../context/CrmDataContext';
import { useTheme } from '../context/ThemeContext';
import {
  cn,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getInitials,
  isOverdueDate,
} from '../lib/utils';
import { ROLE_LABELS, type PageRoute } from '../types/crm';

const CONNECTION_META = {
  live: {
    label: 'Live · Connected',
    dot: 'bg-[#16A36A]',
    text: 'text-[#16A36A] dark:text-emerald-400',
    desc: 'Real-time Firestore listeners are receiving live server updates.',
  },
  cached: {
    label: 'Cached · Offline',
    dot: 'bg-[#F4A340]',
    text: 'text-[#C27803] dark:text-amber-400',
    desc: 'Showing cached local snapshots until server connection resumes.',
  },
  connecting: {
    label: 'Connecting',
    dot: 'bg-[#F4A340] animate-pulse',
    text: 'text-[#C27803] dark:text-amber-400',
    desc: 'Establishing real-time Firestore snapshot streams.',
  },
  error: {
    label: 'Stream Error',
    dot: 'bg-[#E65353]',
    text: 'text-[#E65353] dark:text-rose-400',
    desc: 'One or more live streams reported an error. Try reconnecting.',
  },
} as const;

const CHANGE_TYPE_META = {
  added: {
    label: 'Added',
    color: 'text-[#16A36A] dark:text-emerald-400',
  },
  modified: {
    label: 'Updated',
    color: 'text-[#2878F0] dark:text-blue-400',
  },
  removed: {
    label: 'Removed',
    color: 'text-[#E65353] dark:text-rose-400',
  },
} as const;

const COLLECTION_LABELS: Record<string, string> = {
  leads: 'Leads',
  contacts: 'Contacts',
  companies: 'Companies',
  deals: 'Deals',
  projects: 'Projects',
  tasks: 'Tasks',
  activities: 'Activities',
  meetings: 'Meetings',
  campaigns: 'Campaigns',
  tickets: 'Tickets',
  notifications: 'Notifications',
  automation_rules: 'Rules',
  automation_logs: 'Auto Logs',
  comm_templates: 'Templates',
  team_invites: 'Invites',
};

const COLLECTION_COLORS = [
  '#635BFF',
  '#2878F0',
  '#16A36A',
  '#7C3AED',
  '#0EA5E9',
  '#F4A340',
  '#E65353',
  '#64748B',
];

export function LiveMonitorPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const {
    liveState,
    lastSyncedAt,
    liveEvents,
    activeStreams,
    leads,
    contacts,
    companies,
    deals,
    projects,
    tasks,
    meetings,
    tickets,
    notifications,
    members,
    currency,
    error,
    refreshAll,
    clearLiveEvents,
  } = useCrmData();
  const { theme } = useTheme();

  const [colFilter, setColFilter] = useState('all');
  const [changeFilter, setChangeFilter] = useState<'all' | 'added' | 'modified' | 'removed'>('all');
  const [reconnecting, setReconnecting] = useState(false);

  const conn = CONNECTION_META[liveState];

  const handleReconnect = async () => {
    setReconnecting(true);
    try {
      await refreshAll();
    } finally {
      setTimeout(() => setReconnecting(false), 400);
    }
  };

  // Real-time derived metrics
  const activeLeads = useMemo(
    () => leads.filter((l) => l.status !== 'Converted' && l.status !== 'Unqualified').length,
    [leads]
  );

  const openDeals = useMemo(() => deals.filter((d) => d.status === 'Open'), [deals]);
  const openPipelineValue = useMemo(
    () => openDeals.reduce((sum, d) => sum + Number(d.value || 0), 0),
    [openDeals]
  );

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === 'Active' || p.status === 'Planning'),
    [projects]
  );

  const overdueTasksList = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status !== 'Completed' &&
          (t.status === 'Overdue' || isOverdueDate(t.dueDate, t.status))
      ),
    [tasks]
  );

  const urgentTasksList = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            t.status !== 'Completed' &&
            (t.status === 'Overdue' ||
              isOverdueDate(t.dueDate, t.status) ||
              t.priority === 'Urgent' ||
              t.priority === 'High')
        )
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
        .slice(0, 6),
    [tasks]
  );

  const openTickets = useMemo(
    () => tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed'),
    [tickets]
  );

  const highPriorityTickets = useMemo(
    () =>
      openTickets
        .filter((t) => t.priority === 'Urgent' || t.priority === 'High')
        .slice(0, 6),
    [openTickets]
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const watchProjects = useMemo(
    () =>
      [...projects]
        .filter((p) => p.status !== 'Cancelled' && p.status !== 'Completed')
        .sort((a, b) => {
          const aOver = isOverdueDate(a.dueDate, a.status) ? 0 : 1;
          const bOver = isOverdueDate(b.dueDate, b.status) ? 0 : 1;
          if (aOver !== bOver) return aOver - bOver;
          return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
        })
        .slice(0, 6),
    [projects]
  );

  const closingSoonDeals = useMemo(
    () =>
      [...openDeals]
        .sort((a, b) => (a.expectedCloseDate || '9999').localeCompare(b.expectedCloseDate || '9999'))
        .slice(0, 6),
    [openDeals]
  );

  const collectionStats = useMemo(
    () => [
      { name: 'Leads', count: leads.length },
      { name: 'Contacts', count: contacts.length },
      { name: 'Companies', count: companies.length },
      { name: 'Deals', count: deals.length },
      { name: 'Projects', count: projects.length },
      { name: 'Tasks', count: tasks.length },
      { name: 'Tickets', count: tickets.length },
      { name: 'Meetings', count: meetings.length },
    ],
    [leads, contacts, companies, deals, projects, tasks, tickets, meetings]
  );

  const projectStatusSummary = useMemo(() => {
    const statuses: { label: string; count: number; color: string }[] = [
      { label: 'Planning', count: 0, color: '#2878F0' },
      { label: 'Active', count: 0, color: '#635BFF' },
      { label: 'On Hold', count: 0, color: '#F4A340' },
      { label: 'Completed', count: 0, color: '#16A36A' },
      { label: 'Cancelled', count: 0, color: '#94A3B8' },
    ];
    for (const p of projects) {
      const target = statuses.find((s) => s.label === p.status);
      if (target) target.count += 1;
    }
    return statuses;
  }, [projects]);

  const availableCollections = useMemo(() => {
    const set = new Set<string>();
    liveEvents.forEach((ev) => set.add(ev.collection));
    return Array.from(set).sort();
  }, [liveEvents]);

  const filteredEvents = useMemo(
    () =>
      liveEvents.filter((ev) => {
        if (colFilter !== 'all' && ev.collection !== colFilter) return false;
        if (changeFilter !== 'all' && ev.changeType !== changeFilter) return false;
        return true;
      }),
    [liveEvents, colFilter, changeFilter]
  );

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#232C46' : '#E8EAF0';

  return (
    <div>
      <PageHeader
        title="Live Monitor"
        description="Real-time Firestore snapshot stream across your entire CRM workspace with zero polling."
        actions={
          <button
            type="button"
            onClick={handleReconnect}
            disabled={reconnecting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#131A2E] text-[#172033] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', reconnecting && 'animate-spin')} />
            Reconnect Streams
          </button>
        }
      />

      {/* Real Connection Telemetry Strip */}
      <div className="mb-6 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <Radio className={cn('w-5 h-5 shrink-0 mt-0.5 sm:mt-0', conn.text)} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={cn('w-2 h-2 rounded-full shrink-0', conn.dot)} />
              <span className={cn('text-sm font-semibold', conn.text)}>{conn.label}</span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                {activeStreams} active listeners
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Last server sync: {lastSyncedAt ? format(lastSyncedAt, 'h:mm:ss a') : 'Waiting…'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {error ? error : conn.desc}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
          <span>
            Events captured:{' '}
            <strong className="text-[#172033] dark:text-white font-mono">{liveEvents.length}</strong>
          </span>
          <span>
            Team size:{' '}
            <strong className="text-[#172033] dark:text-white font-mono">{members.length}</strong>
          </span>
        </div>
      </div>

      {/* Live KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <StatCard
          label="Active Leads"
          value={String(activeLeads)}
          meta={`${leads.length} total`}
          icon={UserCheck}
          accent="primary"
        />
        <StatCard
          label="Open Pipeline"
          value={formatCompactCurrency(openPipelineValue, currency)}
          meta={`${openDeals.length} open deals`}
          icon={TrendingUp}
          accent="success"
        />
        <StatCard
          label="Active Projects"
          value={String(activeProjects.length)}
          meta={`${projects.length} tracked`}
          icon={FolderKanban}
          accent="secondary"
        />
        <StatCard
          label="Overdue Tasks"
          value={String(overdueTasksList.length)}
          meta={`${tasks.filter((t) => t.status !== 'Completed').length} open`}
          icon={CheckSquare}
          accent={overdueTasksList.length > 0 ? 'danger' : 'success'}
        />
        <StatCard
          label="Open Tickets"
          value={String(openTickets.length)}
          meta={`${highPriorityTickets.length} high / urgent`}
          icon={LifeBuoy}
          accent={highPriorityTickets.length > 0 ? 'warning' : 'secondary'}
        />
        <StatCard
          label="Unread Alerts"
          value={String(unreadNotifications)}
          meta={`${notifications.length} total`}
          icon={Bell}
          accent={unreadNotifications > 0 ? 'primary' : undefined}
        />
      </div>

      {/* Main Split: Live Change Stream + Collection Volume */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        {/* Real-Time Change Stream */}
        <section className="xl:col-span-2 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl flex flex-col min-h-[380px]">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4 h-4 text-[#635BFF] dark:text-indigo-400 shrink-0" />
              <h2 className="text-sm font-semibold text-[#172033] dark:text-white truncate">
                Live Change Stream
              </h2>
              <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                · {filteredEvents.length}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={colFilter}
                onChange={(e) => setColFilter(e.target.value)}
                aria-label="Filter stream by collection"
                className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none"
              >
                <option value="all">All collections</option>
                {availableCollections.map((c) => (
                  <option key={c} value={c}>
                    {COLLECTION_LABELS[c] || c}
                  </option>
                ))}
              </select>
              <select
                value={changeFilter}
                onChange={(e) =>
                  setChangeFilter(e.target.value as 'all' | 'added' | 'modified' | 'removed')
                }
                aria-label="Filter stream by change type"
                className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none"
              >
                <option value="all">All events</option>
                <option value="added">Added</option>
                <option value="modified">Updated</option>
                <option value="removed">Removed</option>
              </select>
              {liveEvents.length > 0 && (
                <button
                  type="button"
                  onClick={clearLiveEvents}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-[#E65353] hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear feed
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[360px] divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {filteredEvents.length === 0 ? (
              <div className="py-16 px-6 text-center">
                <Radio className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                  Waiting for live database changes
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
                  Every record created, updated, or deleted in this workspace — whether from this
                  window, another browser tab, or another teammate&apos;s device — streams here
                  immediately via Firestore <span className="font-mono">onSnapshot</span>.
                </p>
              </div>
            ) : (
              filteredEvents.map((ev) => {
                const meta = CHANGE_TYPE_META[ev.changeType];
                return (
                  <div
                    key={ev.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn('text-xs font-semibold', meta.color)}>
                          {meta.label}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {COLLECTION_LABELS[ev.collection] || ev.collection}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="text-sm font-medium text-[#172033] dark:text-white truncate max-w-[320px]">
                          {ev.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 font-mono truncate">
                        {ev.docId}
                        {ev.fromCache ? ' · cached' : ' · server'}
                      </div>
                    </div>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums shrink-0">
                      {formatDate(ev.timestamp, 'h:mm:ss a')}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Live Record Counts by Collection */}
        <section className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
              Live Collection Volume
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Document counts currently streamed into view.
            </p>
          </div>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={collectionStats}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridColor} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={76}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: theme === 'dark' ? 'rgba(99,91,255,0.08)' : 'rgba(99,91,255,0.05)' }}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#131A2E' : '#FFFFFF',
                    borderColor: gridColor,
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: theme === 'dark' ? '#FFFFFF' : '#172033',
                  }}
                />
                <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={16}>
                  {collectionStats.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={COLLECTION_COLORS[idx % COLLECTION_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-4 mt-4 border-t border-[#E8EAF0] dark:border-[#232C46]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Project status mix
              </span>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
              >
                View projects
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {projectStatusSummary.map((s) => (
                <div key={s.label} className="flex items-center justify-between text-xs gap-2">
                  <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.label}
                  </span>
                  <span className="font-mono font-semibold text-[#172033] dark:text-white tabular-nums">
                    {s.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Live Watchlists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Active & At-Risk Projects */}
        <section className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[#635BFF] dark:text-indigo-400" />
              <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
                Active & At-Risk Projects
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
            >
              Open Projects
            </button>
          </div>
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {watchProjects.length === 0 ? (
              <div className="py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No active projects right now.
              </div>
            ) : (
              watchProjects.map((p) => {
                const overdue = isOverdueDate(p.dueDate, p.status);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onNavigate('projects')}
                    className="w-full px-5 py-3.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                          {p.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                          <StatusText label={p.status} />
                          <span>·</span>
                          <span>{p.companyName || 'Internal'}</span>
                          <span>·</span>
                          <span className={cn('tabular-nums', overdue && 'text-[#E65353] font-medium')}>
                            Due {p.dueDate ? formatDate(p.dueDate) : 'TBD'}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#172033] dark:text-white tabular-nums shrink-0">
                        {p.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          overdue ? 'bg-[#E65353]' : 'bg-[#635BFF]'
                        )}
                        style={{ width: `${Math.max(0, Math.min(100, p.progress))}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Closing-Soon Deals */}
        <section className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#16A36A] dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
                Closing-Soon Deals
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('deals')}
              className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
            >
              Open Deals
            </button>
          </div>
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {closingSoonDeals.length === 0 ? (
              <div className="py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No open deals currently tracked.
              </div>
            ) : (
              closingSoonDeals.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onNavigate('deals')}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                      {d.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                      <StatusText label={d.stage} />
                      <span>·</span>
                      <span>{d.companyName || 'Account'}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        Close {d.expectedCloseDate ? formatDate(d.expectedCloseDate) : 'TBD'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold text-[#172033] dark:text-white tabular-nums">
                      {formatCurrency(d.value, currency)}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {d.probability}% prob
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        {/* Overdue & Urgent Tasks */}
        <section className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#E65353] dark:text-rose-400" />
              <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
                Overdue & Urgent Tasks
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
            >
              Open Tasks
            </button>
          </div>
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {urgentTasksList.length === 0 ? (
              <div className="py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No overdue or urgent tasks. Great shape.
              </div>
            ) : (
              urgentTasksList.map((t) => {
                const overdue = t.status === 'Overdue' || isOverdueDate(t.dueDate, t.status);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                        {t.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                        <StatusText label={t.priority} />
                        <span>·</span>
                        <span>{t.assignedName || 'Unassigned'}</span>
                        {t.relatedName && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[160px]">{t.relatedName}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <span
                      className={cn(
                        'text-xs font-mono tabular-nums shrink-0',
                        overdue
                          ? 'text-[#E65353] dark:text-rose-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      {t.dueDate ? formatDate(t.dueDate) : 'No due'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* High-Priority Open Tickets */}
        <section className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-[#C27803] dark:text-amber-400" />
              <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
                High-Priority Open Tickets
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('support')}
              className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
            >
              Open Support
            </button>
          </div>
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {highPriorityTickets.length === 0 ? (
              <div className="py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No urgent or high-priority open tickets.
              </div>
            ) : (
              highPriorityTickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onNavigate('support')}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                      {t.subject}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                      <StatusText label={t.priority} />
                      <span>·</span>
                      <StatusText label={t.status} />
                      <span>·</span>
                      <span>{t.contactName || 'Customer'}</span>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400 font-mono shrink-0">
                    {t.ticketCode || 'TICKET'}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Team Roster */}
      <section className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UsersRound className="w-4 h-4 text-[#2878F0] dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
              Workspace Team Roster
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('team')}
            className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
          >
            Manage Team
          </button>
        </div>
        {members.length === 0 ? (
          <div className="py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
            No workspace members loaded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-[#E8EAF0] dark:bg-[#232C46]">
            {members.map((m) => (
              <div
                key={m.id}
                className="bg-white dark:bg-[#131A2E] px-5 py-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {m.photoURL ? (
                    <img
                      src={m.photoURL}
                      alt={m.displayName}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-[#E8EAF0] dark:border-[#232C46] shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#635BFF] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {getInitials(m.displayName)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                      {m.displayName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {ROLE_LABELS[m.role]}
                      {m.title ? ` · ${m.title}` : ''}
                    </div>
                  </div>
                </div>
                <StatusText label={m.active ? 'Active' : 'Inactive'} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
