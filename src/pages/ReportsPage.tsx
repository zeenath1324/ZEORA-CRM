import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Printer } from 'lucide-react';
import { PageHeader } from '../components/ui/StatCard';
import { useCrmData } from '../context/CrmDataContext';
import { useTheme } from '../context/ThemeContext';
import { exportToCsv, formatCompactCurrency, formatCurrency } from '../lib/utils';
import { DEAL_STAGES } from '../types/crm';

type ReportTab = 'sales' | 'leads' | 'customers' | 'campaigns' | 'team' | 'support' | 'activities';

export function ReportsPage() {
  const { leads, contacts, deals, campaigns, tickets, activities, members, currency } = useCrmData();
  const { theme } = useTheme();
  const [tab, setTab] = useState<ReportTab>('sales');
  const [ownerFilter, setOwnerFilter] = useState('All');

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#232C46' : '#E8EAF0';
  const tickFill = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#131A2E' : '#FFFFFF',
    border: `1px solid ${isDark ? '#232C46' : '#E8EAF0'}`,
    borderRadius: 8,
    fontSize: 12,
  };

  const filteredDeals = useMemo(
    () => (ownerFilter === 'All' ? deals : deals.filter((d) => d.ownerId === ownerFilter || d.ownerName === ownerFilter)),
    [deals, ownerFilter]
  );
  const filteredLeads = useMemo(
    () => (ownerFilter === 'All' ? leads : leads.filter((l) => l.assignedTo === ownerFilter || l.assignedName === ownerFilter)),
    [leads, ownerFilter]
  );

  const reportData = useMemo(() => {
    switch (tab) {
      case 'sales':
        return {
          title: 'Sales & Pipeline Stage Report',
          chart: DEAL_STAGES.map((st) => ({
            label: st.replace('Closed ', ''),
            value: filteredDeals.filter((d) => d.stage === st).reduce((s, d) => s + Number(d.value || 0), 0),
          })),
          isCurrency: true,
          rows: filteredDeals.map((d) => ({
            Title: d.title,
            Company: d.companyName || '—',
            Stage: d.stage,
            Value: d.value,
            Probability: `${d.probability}%`,
            Owner: d.ownerName || '—',
            CloseDate: d.expectedCloseDate || '—',
          })),
        };
      case 'leads': {
        const statuses = ['New', 'Contacted', 'Qualified', 'Converted', 'Unqualified'];
        return {
          title: 'Lead Lifecycle Report',
          chart: statuses.map((st) => ({ label: st, value: filteredLeads.filter((l) => l.status === st).length })),
          isCurrency: false,
          rows: filteredLeads.map((l) => ({
            Name: `${l.firstName} ${l.lastName || ''}`.trim(),
            Company: l.company || '—',
            Source: l.source || '—',
            Status: l.status,
            Score: l.score || 0,
            EstValue: l.estimatedValue,
          })),
        };
      }
      case 'customers': {
        const statuses = ['Active', 'Prospect', 'Customer', 'Inactive'];
        return {
          title: 'Customer Directory Report',
          chart: statuses.map((st) => ({ label: st, value: contacts.filter((c) => c.status === st).length })),
          isCurrency: false,
          rows: contacts.map((c) => ({
            Name: c.fullName,
            Email: c.email || '—',
            Company: c.companyName || '—',
            Status: c.status,
            FollowUp: c.followUpDate || '—',
          })),
        };
      }
      case 'campaigns':
        return {
          title: 'Campaign Performance Report',
          chart: campaigns.map((c) => ({ label: c.name.slice(0, 14), value: Number(c.spend || 0) })),
          isCurrency: true,
          rows: campaigns.map((c) => ({
            Name: c.name,
            Type: c.type,
            Status: c.status,
            Budget: c.budget,
            Spend: c.spend || 0,
            Start: c.startDate || '—',
            End: c.endDate || '—',
          })),
        };
      case 'team': {
        const repRows = members.map((m) => {
          const repDeals = deals.filter((d) => d.ownerId === m.uid);
          const won = repDeals.filter((d) => d.status === 'Won' || d.stage === 'Closed Won').reduce((s, d) => s + Number(d.value || 0), 0);
          return {
            Member: m.displayName,
            Role: m.role,
            LeadsAssigned: leads.filter((l) => l.assignedTo === m.uid).length,
            DealsCount: repDeals.length,
            WonRevenue: won,
          };
        });
        return {
          title: 'Employee Performance Report',
          chart: repRows.map((r) => ({ label: r.Member.split(' ')[0], value: r.WonRevenue })),
          isCurrency: true,
          rows: repRows,
        };
      }
      case 'support': {
        const statuses = ['Open', 'In Progress', 'Waiting', 'Resolved', 'Closed'];
        return {
          title: 'Support Ticket Report',
          chart: statuses.map((st) => ({ label: st, value: tickets.filter((t) => t.status === st).length })),
          isCurrency: false,
          rows: tickets.map((t) => ({
            Code: t.ticketCode || '—',
            Subject: t.subject,
            Category: t.category || 'General',
            Priority: t.priority,
            Status: t.status,
            Agent: t.assignedName || '—',
          })),
        };
      }
      case 'activities': {
        const types = ['Call', 'Meeting', 'Email', 'Follow-up', 'Note', 'Other'];
        return {
          title: 'Sales Activity Report',
          chart: types.map((tp) => ({ label: tp, value: activities.filter((a) => a.type === tp).length })),
          isCurrency: false,
          rows: activities.map((a) => ({
            Type: a.type,
            Subject: a.subject,
            Related: a.relatedName || '—',
            Outcome: a.outcome || '—',
            PerformedBy: a.performedByName || '—',
          })),
        };
      }
    }
  }, [tab, filteredDeals, filteredLeads, contacts, campaigns, members, deals, leads, tickets, activities]);

  const tabs: { id: ReportTab; label: string }[] = [
    { id: 'sales', label: 'Sales & Deals' },
    { id: 'leads', label: 'Leads' },
    { id: 'customers', label: 'Customers' },
    { id: 'campaigns', label: 'Campaigns' },
    { id: 'team', label: 'Team' },
    { id: 'support', label: 'Support' },
    { id: 'activities', label: 'Activities' },
  ];

  const headers = reportData.rows.length > 0 ? Object.keys(reportData.rows[0]) : [];

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        description="Live operational reports generated directly from your saved Cloud Firestore records."
        actions={
          <div className="flex items-center gap-2 no-print">
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]"
            >
              <option value="All">All team members</option>
              {members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}
            </select>
            <button
              type="button"
              onClick={() => exportToCsv(`zeora-report-${tab}`, reportData.rows as Record<string, unknown>[])}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#131A2E]"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#635BFF] text-white"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report
            </button>
          </div>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-lg mb-5 overflow-x-auto no-print">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              tab === t.id ? 'bg-[#635BFF] text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 mb-5">
        <h2 className="text-sm font-semibold text-[#172033] dark:text-white mb-4">{reportData.title}</h2>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={reportData.chart}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: tickFill, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tickFormatter={(v) => (reportData.isCurrency ? formatCompactCurrency(v, currency) : String(v))}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(v: unknown) => (reportData.isCurrency ? formatCurrency(Number(v), currency) : String(v))}
              />
              <Bar dataKey="value" fill="#635BFF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          {reportData.rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">No records available for this report.</div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] bg-slate-50/70 dark:bg-slate-900/40 font-semibold text-slate-500">
                  {headers.map((h) => (
                    <th key={h} className="py-3 px-4 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                {reportData.rows.map((row, idx) => (
                  <tr key={idx}>
                    {headers.map((h) => {
                      const val = (row as Record<string, unknown>)[h];
                      const formatted =
                        (h === 'Value' || h === 'Budget' || h === 'Spend' || h === 'EstValue' || h === 'WonRevenue') &&
                        typeof val === 'number'
                          ? formatCurrency(val, currency)
                          : String(val ?? '—');
                      return (
                        <td key={h} className="py-2.5 px-4 font-mono tabular-nums text-[#172033] dark:text-slate-200 whitespace-nowrap">
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
