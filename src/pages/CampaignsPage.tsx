import { useMemo, useState, type FormEvent } from 'react';
import { DollarSign, Megaphone, Pencil, Plus, Trash2, TrendingUp, UserCheck } from 'lucide-react';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, StatCard, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, formatCompactCurrency, formatCurrency, truncate } from '../lib/utils';
import { LEAD_SOURCES, type Campaign, type CampaignStatus } from '../types/crm';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function CampaignsPage() {
  const { account } = useAuth();
  const { campaigns, leads, currency, loading, addItem, patchItem, removeItem, refreshAll } = useCrmData();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    type: 'Paid Social',
    source: 'LinkedIn',
    startDate: '',
    endDate: '',
    budget: 5000,
    spend: 0,
    status: 'Draft' as CampaignStatus,
    notes: '',
  });

  const rows = useMemo(() => {
    return campaigns.map((c) => {
      const linked = leads.filter((l) => l.campaignId === c.id || (c.source && l.source === c.source));
      const qualified = linked.filter((l) => l.status === 'Qualified' || l.status === 'Converted').length;
      const estimatedRevenue = linked.reduce((s, l) => s + Number(l.estimatedValue || 0), 0);
      const conversion = linked.length > 0 ? Math.round((qualified / linked.length) * 100) : 0;
      const cpl = linked.length > 0 ? Number(c.spend || 0) / linked.length : 0;
      return { ...c, leadCount: linked.length, conversion, estimatedRevenue, cpl };
    });
  }, [campaigns, leads]);

  const totalBudget = campaigns.reduce((s, c) => s + Number(c.budget || 0), 0);
  const totalSpend = campaigns.reduce((s, c) => s + Number(c.spend || 0), 0);
  const totalAttributed = rows.reduce((s, r) => s + r.estimatedRevenue, 0);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', type: 'Paid Social', source: 'LinkedIn', startDate: '', endDate: '', budget: 5000, spend: 0, status: 'Active', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (c: Campaign) => {
    setEditing(c);
    setForm({
      name: c.name,
      type: c.type,
      source: c.source || 'Website',
      startDate: c.startDate || '',
      endDate: c.endDate || '',
      budget: Number(c.budget || 0),
      spend: Number(c.spend || 0),
      status: c.status,
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: truncate(form.name.trim(), 140),
        type: truncate(form.type, 60),
        source: truncate(form.source, 60),
        startDate: form.startDate,
        endDate: form.endDate,
        budget: Math.max(0, Number(form.budget || 0)),
        spend: Math.max(0, Number(form.spend || 0)),
        status: form.status,
        notes: truncate(form.notes, 1500),
      };
      if (editing) {
        await patchItem('campaigns', editing.id, payload);
        toast.success('Campaign updated.');
      } else {
        await addItem('campaigns', 'camp', { ...payload, isDemo: false });
        toast.success('Campaign created.');
      }
      setModalOpen(false);
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Marketing Campaigns"
        description="Track budgets, spend, linked lead generation, and estimated revenue attribution."
        actions={
          canWrite ? (
            <button type="button" onClick={openCreate} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white">
              <Plus className="w-3.5 h-3.5" />
              New Campaign
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Campaigns" value={String(campaigns.length)} meta={`${campaigns.filter((c) => c.status === 'Active').length} active`} icon={Megaphone} accent="primary" />
        <StatCard label="Total Budget" value={formatCompactCurrency(totalBudget, currency)} meta={`${formatCompactCurrency(totalSpend, currency)} spent`} icon={DollarSign} accent="secondary" />
        <StatCard label="Leads Generated" value={String(rows.reduce((s, r) => s + r.leadCount, 0))} meta="Matched by campaign or source" icon={UserCheck} accent="success" />
        <StatCard label="Est. Pipeline Attributed" value={formatCompactCurrency(totalAttributed, currency)} meta="Estimated from linked lead values" icon={TrendingUp} accent="warning" />
      </div>

      {loading ? (
        <TableSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No marketing campaigns yet"
          description="Create campaigns to measure acquisition channels, budgets, and estimated pipeline attribution."
          actionLabel={canWrite ? 'Create Campaign' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Budget / Spend</th>
                  <th className="py-3 px-4 text-right">Leads</th>
                  <th className="py-3 px-4 text-right">Conv.</th>
                  <th className="py-3 px-4 text-right">Est. Revenue*</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46] text-sm">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#172033] dark:text-white">
                        {r.name}
                        <DemoMarker isDemo={r.isDemo} />
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {r.startDate || '—'} → {r.endDate || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {r.type} · {r.source || '—'}
                    </td>
                    <td className="py-3 px-4"><StatusText label={r.status} /></td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      <div>{formatCurrency(r.budget, currency)}</div>
                      <div className="text-slate-400">{formatCurrency(r.spend, currency)} spent</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{r.leadCount}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{r.conversion}%</td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#16A36A] dark:text-emerald-400 tabular-nums">
                      {formatCurrency(r.estimatedRevenue, currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canWrite && (
                        <div className="inline-flex gap-1">
                          <button type="button" onClick={() => openEdit(r)} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><Pencil className="w-4 h-4" /></button>
                          <button type="button" onClick={() => setDeleteTarget(r)} className="p-1.5 rounded-md text-slate-500 hover:text-[#E65353]"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-[#E8EAF0] dark:border-[#232C46] text-[11px] text-slate-400">
            *Estimated revenue reflects the sum of estimated values on leads linked directly by campaign ID or matching lead source.
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Campaign' : 'New Campaign'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Campaign Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Type</label>
              <input value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Lead Source Match</label>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className={inputCls}>
                {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Start Date</label>
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">End Date</label>
              <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Budget ({currency})</label>
              <input type="number" min={0} value={form.budget} onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Spend to Date ({currency})</label>
              <input type="number" min={0} value={form.spend} onChange={(e) => setForm({ ...form, spend: Number(e.target.value) })} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CampaignStatus })} className={inputCls}>
                {(['Draft', 'Active', 'Paused', 'Completed'] as CampaignStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">Save Campaign</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete campaign?"
        message={`Delete "${deleteTarget?.name || ''}" permanently?`}
        loading={saving}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setSaving(true);
          await removeItem('campaigns', deleteTarget.id);
          setDeleteTarget(null);
          setSaving(false);
          toast.success('Campaign deleted.');
          await refreshAll();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
