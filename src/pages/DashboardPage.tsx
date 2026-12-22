import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CheckSquare,
  Database,
  DollarSign,
  Plus,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { format, isSameMonth, subDays, subMonths } from 'date-fns';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { PageHeader, StatCard } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  canWriteCRM,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  isOverdueDate,
  toDateObj,
} from '../lib/utils';
import { DEAL_STAGES, type PageRoute } from '../types/crm';

const CHART_COLORS = ['#635BFF', '#2878F0', '#16A36A', '#F4A340', '#E65353', '#64748B'];

export function DashboardPage({ onNavigate }: { onNavigate: (r: PageRoute) => void }) {
  const { account, organization } = useAuth();
  const {
    leads,
    contacts,
    deals,
    tasks,
    activities,
    meetings,
    currency,
    loading,
    loadDemoData,
  } = useCrmData();
  const { theme } = useTheme();
  const toast = useToast();
  const [range, setRange] = useState<'7d' | '30d' | '90d' | 'all'>('all');
  const [seeding, setSeeding] = useState(false);

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#232C46' : '#E8EAF0';
  const axisTick = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#131A2E' : '#FFFFFF',
    border: `1px solid ${isDark ? '#232C46' : '#E8EAF0'}`,
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#E8ECF5' : '#172033',
  };

  const isEmpty = !loading && leads.length === 0 && contacts.length === 0 && deals.length === 0;

  const cutoff = useMemo(() => {
    if (range === 'all') return null;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    return subDays(new Date(), days);
  }, [range]);

  const inRange = (d?: unknown) => {
    if (!cutoff) return true;
    const dt = toDateObj(d as string);
    if (!dt) return true;
    return dt >= cutoff;
  };

  const metrics = useMemo(() => {
    const fLeads = leads.filter((l) => inRange(l.createdAt));
    const fDeals = deals.filter((d) => inRange(d.createdAt));
    const fContacts = contacts.filter((c) => inRange(c.createdAt));
    const wonDeals = fDeals.filter((d) => d.stage === 'Closed Won' || d.status === 'Won');
    const activeDeals = fDeals.filter((d) => d.status === 'Open');
    const convertedLeads = fLeads.filter((l) => l.status === 'Converted' || l.status === 'Qualified');
    const totalRevenue = wonDeals.reduce((sum, d) => sum + Number(d.value || 0), 0);
    const now = new Date();
    const monthlyRevenue = wonDeals
      .filter((d) => {
        const dt = toDateObj(d.expectedCloseDate || d.createdAt);
        return dt ? isSameMonth(dt, now) : true;
      })
      .reduce((sum, d) => sum + Number(d.value || 0), 0);
    const pendingTasks = tasks.filter((t) => t.status === 'Pending' || t.status === 'In Progress').length;
    const overdueTasks = tasks.filter(
      (t) => t.status === 'Overdue' || isOverdueDate(t.dueDate, t.status)
    ).length;
    const convRate = fLeads.length > 0 ? Math.round((convertedLeads.length / fLeads.length) * 100) : 0;

    return {
      totalLeads: fLeads.length,
      totalCustomers: fContacts.length,
      activeDeals: activeDeals.length,
      convRate,
      totalRevenue,
      monthlyRevenue,
      pendingTasks,
      overdueTasks,
      pipelineValue: activeDeals.reduce((s, d) => s + Number(d.value || 0), 0),
    };
  }, [leads, deals, contacts, tasks, cutoff]);

  // 1. Revenue Overview (last 6 months)
  const revenueSeries = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, idx) => subMonths(new Date(), 5 - idx));
    return months.map((m) => {
      const won = deals
        .filter((d) => {
          const dt = toDateObj(d.expectedCloseDate || d.createdAt);
          return dt && isSameMonth(dt, m) && (d.stage === 'Closed Won' || d.status === 'Won');
        })
        .reduce((s, d) => s + Number(d.value || 0), 0);
      const open = deals
        .filter((d) => {
          const dt = toDateObj(d.expectedCloseDate || d.createdAt);
          return dt && isSameMonth(dt, m) && d.status === 'Open';
        })
        .reduce((s, d) => s + Number(d.value || 0), 0);
      return { month: format(m, 'MMM'), won, pipeline: open };
    });
  }, [deals]);

  // 2. Lead Conversion Funnel
  const leadStatusSeries = useMemo(() => {
    const order = ['New', 'Contacted', 'Qualified', 'Converted', 'Unqualified'];
    return order.map((st) => ({
      status: st,
      count: leads.filter((l) => l.status === st).length,
    }));
  }, [leads]);

  // 3. Pipeline by Stage
  const pipelineSeries = useMemo(() => {
    return DEAL_STAGES.map((stage) => ({
      stage: stage.replace('Closed ', ''),
      value: deals.filter((d) => d.stage === stage).reduce((s, d) => s + Number(d.value || 0), 0),
      count: deals.filter((d) => d.stage === stage).length,
    }));
  }, [deals]);

  // 4. Lead Source Distribution
  const sourceSeries = useMemo(() => {
    const map = new Map<string, number>();
    leads.forEach((l) => {
      const src = l.source || 'Direct';
      map.set(src, (map.get(src) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [leads]);

  // 5. Sales Performance by Executive
  const repSeries = useMemo(() => {
    const map = new Map<string, { name: string; won: number; open: number; dealsCount: number }>();
    deals.forEach((d) => {
      const rep = d.ownerName || 'Unassigned';
      const cur = map.get(rep) || { name: rep, won: 0, open: 0, dealsCount: 0 };
      if (d.status === 'Won' || d.stage === 'Closed Won') cur.won += Number(d.value || 0);
      else if (d.status === 'Open') cur.open += Number(d.value || 0);
      cur.dealsCount += 1;
      map.set(rep, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.won + b.open - (a.won + a.open));
  }, [deals]);

  // 6. Monthly Customer Growth
  const customerGrowthSeries = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, idx) => subMonths(new Date(), 5 - idx));
    let running = 0;
    return months.map((m) => {
      const added = contacts.filter((c) => {
        const dt = toDateObj(c.createdAt);
        return dt && isSameMonth(dt, m);
      }).length;
      running += added;
      return { month: format(m, 'MMM'), customers: running };
    });
  }, [contacts]);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      await loadDemoData();
      toast.success('Demo CRM dataset loaded. Records are labeled Demo and can be cleared in Settings.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load demo records.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${account?.displayName?.split(' ')[0] || 'there'}`}
        description={`Live sales, pipeline, and customer metrics for ${organization?.name || 'your workspace'}.`}
        actions={
          <>
            <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-lg">
              {(
                [
                  ['7d', '7d'],
                  ['30d', '30d'],
                  ['90d', '90d'],
                  ['all', 'All'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRange(id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    range === id
                      ? 'bg-[#635BFF] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#172033] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {canWriteCRM(account?.role) && (
              <button
                type="button"
                onClick={() => onNavigate('deals')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                New Deal
              </button>
            )}
          </>
        }
      />

      {isEmpty && canWriteCRM(account?.role) && (
        <div className="mb-6 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Database className="w-5 h-5 text-[#635BFF] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-[#172033] dark:text-white">
                Your CRM workspace is ready
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Load a sample dataset labeled <strong className="text-[#172033] dark:text-white">Demo</strong> to explore charts, pipeline Kanban, campaigns, and automations—or start creating real records right away.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Add First Lead
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDemo}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {seeding ? 'Loading...' : 'Load Demo Dataset'}
            </button>
          </div>
        </div>
      )}

      {/* 8 Live KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Revenue (Won)"
          value={formatCompactCurrency(metrics.totalRevenue, currency)}
          meta={`${formatCompactCurrency(metrics.monthlyRevenue, currency)} this month`}
          icon={DollarSign}
          accent="success"
        />
        <StatCard
          label="Active Deals"
          value={String(metrics.activeDeals)}
          meta={`${formatCompactCurrency(metrics.pipelineValue, currency)} open pipeline`}
          icon={Briefcase}
          accent="primary"
        />
        <StatCard
          label="Total Leads"
          value={String(metrics.totalLeads)}
          meta={`${metrics.convRate}% qualified / converted`}
          icon={UserCheck}
          accent="secondary"
        />
        <StatCard
          label="Total Customers"
          value={String(metrics.totalCustomers)}
          meta="Linked contacts & accounts"
          icon={Users}
          accent="primary"
        />
        <StatCard
          label="Conversion Rate"
          value={`${metrics.convRate}%`}
          meta="Leads qualified or converted"
          icon={TrendingUp}
          accent="success"
        />
        <StatCard
          label="Monthly Revenue"
          value={formatCompactCurrency(metrics.monthlyRevenue, currency)}
          meta="Closed Won this month"
          icon={DollarSign}
          accent="secondary"
        />
        <StatCard
          label="Pending Tasks"
          value={String(metrics.pendingTasks)}
          meta="Open & in progress"
          icon={CheckSquare}
          accent="warning"
        />
        <StatCard
          label="Overdue Activities"
          value={String(metrics.overdueTasks)}
          meta="Requires immediate follow-up"
          icon={AlertTriangle}
          accent={metrics.overdueTasks > 0 ? 'danger' : 'success'}
        />
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {(
          [
            ['Add Lead', 'leads'],
            ['New Contact', 'contacts'],
            ['Open Pipeline', 'pipeline'],
            ['Schedule Meeting', 'calendar'],
            ['Log Activity', 'activities'],
            ['Create Ticket', 'support'],
          ] as [string, PageRoute][]
        ).map(([label, target]) => (
          <button
            key={target}
            type="button"
            onClick={() => onNavigate(target)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-slate-200 hover:border-[#635BFF] dark:hover:border-indigo-400 transition-colors whitespace-nowrap"
          >
            {label}
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </button>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <div className="lg:col-span-8 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 min-w-0">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Revenue Overview</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Won revenue vs open pipeline over the last 6 months
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries}>
                <defs>
                  <linearGradient id="wonGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#635BFF" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#635BFF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="pipeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2878F0" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#2878F0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: axisTick, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisTick, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactCurrency(v, currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: unknown) => formatCurrency(Number(v), currency)}
                />
                <Area type="monotone" dataKey="won" name="Won Revenue" stroke="#635BFF" strokeWidth={2} fill="url(#wonGrad)" />
                <Area type="monotone" dataKey="pipeline" name="Open Pipeline" stroke="#2878F0" strokeWidth={2} fill="url(#pipeGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 min-w-0">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Lead Sources</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Distribution across acquisition channels</p>
          </div>
          {sourceSeries.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-xs text-slate-400">
              Add leads to view source breakdown
            </div>
          ) : (
            <div className="h-[260px] flex flex-col">
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sourceSeries}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {sourceSeries.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 mt-2">
                {sourceSeries.slice(0, 5).map((s, i) => (
                  <span key={s.name} className="inline-flex items-center gap-1.5 tabular-nums">
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                    />
                    {s.name} ({s.value})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 min-w-0">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Deal Pipeline Overview</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total value by stage</p>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineSeries}>
                <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="stage" tick={{ fill: axisTick, fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisTick, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactCurrency(v, currency)}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => formatCurrency(Number(v), currency)} />
                <Bar dataKey="value" name="Value" fill="#635BFF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 min-w-0">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Lead Conversion</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Volume by lifecycle stage</p>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={leadStatusSeries}>
                <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="status" tick={{ fill: axisTick, fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisTick, fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Leads" fill="#2878F0" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 min-w-0 md:col-span-2 lg:col-span-1">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Monthly Customer Growth</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Cumulative contacts recorded</p>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={customerGrowthSeries}>
                <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisTick, fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="customers" name="Customers" stroke="#16A36A" strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Operational Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Recent Leads</h3>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {leads.slice(0, 5).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No leads recorded yet.</div>
            ) : (
              leads.slice(0, 5).map((l) => (
                <div key={l.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                      {l.firstName} {l.lastName}
                      <DemoMarker isDemo={l.isDemo} />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {l.company || 'No company'} · {l.source || 'Direct'}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono text-xs text-[#172033] dark:text-slate-200 tabular-nums">
                      {formatCurrency(l.estimatedValue, currency)}
                    </span>
                    <StatusText label={l.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Sales Performance</h3>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
            >
              Open reports
            </button>
          </div>
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {repSeries.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No deal performance data yet.</div>
            ) : (
              repSeries.slice(0, 5).map((r) => (
                <div key={r.name} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#172033] dark:text-white truncate">{r.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {r.dealsCount} deals
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-semibold text-[#16A36A] dark:text-emerald-400 tabular-nums">
                      {formatCurrency(r.won, currency)} won
                    </div>
                    <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {formatCurrency(r.open, currency)} open
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Recent Activities</h3>
            <button
              type="button"
              onClick={() => onNavigate('activities')}
              className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
            >
              Timeline
            </button>
          </div>
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {activities.slice(0, 4).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No activities logged yet.</div>
            ) : (
              activities.slice(0, 4).map((a) => (
                <div key={a.id} className="px-5 py-3">
                  <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                    {a.subject}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {a.type} · {a.relatedName || 'General'} · {formatDate(a.occurredAt || a.createdAt)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Upcoming Meetings</h3>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
            >
              Calendar
            </button>
          </div>
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {meetings.filter((m) => m.status === 'Scheduled').slice(0, 4).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No upcoming meetings scheduled.</div>
            ) : (
              meetings
                .filter((m) => m.status === 'Scheduled')
                .slice(0, 4)
                .map((m) => (
                  <div key={m.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                        {m.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {m.kind} · {m.relatedName || m.location || 'Scheduled'}
                      </div>
                    </div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {m.date} · {m.startTime}
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
