import { useMemo, useState, type FormEvent } from 'react';
import { Briefcase, DollarSign, Pencil, Plus, Search, Trash2, TrendingUp } from 'lucide-react';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, StatCard, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, formatCompactCurrency, formatCurrency, truncate } from '../lib/utils';
import {
  DEAL_STAGES,
  STAGE_PROBABILITY,
  type Deal,
  type DealStage,
  type PriorityLevel,
} from '../types/crm';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

const emptyForm = {
  title: '',
  value: 0,
  stage: 'Qualification' as DealStage,
  probability: 20,
  priority: 'Medium' as PriorityLevel,
  expectedCloseDate: '',
  contactId: '',
  companyId: '',
  ownerId: '',
  source: '',
  notes: '',
};

export function DealsPage() {
  const { account } = useAuth();
  const { deals, contacts, companies, members, currency, loading, addItem, patchItem, removeItem, refreshAll, runAutomations } = useCrmData();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<Deal | null>(null);
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    const open = deals.filter((d) => d.status === 'Open');
    const won = deals.filter((d) => d.stage === 'Closed Won' || d.status === 'Won');
    const lost = deals.filter((d) => d.stage === 'Closed Lost' || d.status === 'Lost');
    const totalPipeline = open.reduce((s, d) => s + Number(d.value || 0), 0);
    const weightedPipeline = open.reduce(
      (s, d) => s + (Number(d.value || 0) * Number(d.probability || 0)) / 100,
      0
    );
    const wonRevenue = won.reduce((s, d) => s + Number(d.value || 0), 0);
    const lostValue = lost.reduce((s, d) => s + Number(d.value || 0), 0);
    const convPct = won.length + lost.length > 0 ? Math.round((won.length / (won.length + lost.length)) * 100) : 0;
    return { totalPipeline, weightedPipeline, wonRevenue, lostValue, convPct };
  }, [deals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals
      .filter((d) => (stageFilter === 'All' ? true : d.stage === stageFilter))
      .filter((d) =>
        !q || [d.title, d.companyName, d.contactName, d.ownerName].some((v) => (v || '').toLowerCase().includes(q))
      )
      .sort((a, b) => Number(b.value || 0) - Number(a.value || 0));
  }, [deals, search, stageFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, ownerId: account?.uid || '' });
    setModalOpen(true);
  };

  const openEdit = (d: Deal) => {
    setEditing(d);
    setForm({
      title: d.title,
      value: Number(d.value || 0),
      stage: d.stage,
      probability: Number(d.probability ?? STAGE_PROBABILITY[d.stage]),
      priority: d.priority || 'Medium',
      expectedCloseDate: d.expectedCloseDate || '',
      contactId: d.contactId || '',
      companyId: d.companyId || '',
      ownerId: d.ownerId || account?.uid || '',
      source: d.source || '',
      notes: d.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const contact = contacts.find((c) => c.id === form.contactId);
      const company = companies.find((c) => c.id === form.companyId);
      const owner = members.find((m) => m.uid === form.ownerId);
      const status =
        form.stage === 'Closed Won' ? 'Won' : form.stage === 'Closed Lost' ? 'Lost' : 'Open';
      const payload = {
        title: truncate(form.title.trim(), 160),
        value: Math.max(0, Number(form.value || 0)),
        stage: form.stage,
        probability: Math.max(0, Math.min(100, Number(form.probability))),
        priority: form.priority,
        status,
        expectedCloseDate: truncate(form.expectedCloseDate, 40),
        contactId: truncate(form.contactId, 128),
        contactName: truncate(contact?.fullName || editing?.contactName || '', 140),
        companyId: truncate(form.companyId, 128),
        companyName: truncate(company?.name || editing?.companyName || '', 140),
        ownerId: truncate(form.ownerId || account?.uid || '', 128),
        ownerName: truncate(owner?.displayName || account?.displayName || '', 100),
        source: truncate(form.source, 60),
        notes: truncate(form.notes, 2000),
      };

      if (editing) {
        await patchItem('deals', editing.id, payload);
        if (editing.stage !== 'Closed Won' && form.stage === 'Closed Won') {
          await runAutomations('deal.won', form.title, editing.id);
        }
        toast.success('Deal updated.');
      } else {
        const id = await addItem('deals', 'deal', { ...payload, isDemo: false });
        if (form.stage === 'Closed Won') {
          await runAutomations('deal.won', form.title, id);
        }
        toast.success('Deal created.');
      }
      setModalOpen(false);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save deal.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await removeItem('deals', deleteTarget.id);
      setDeleteTarget(null);
      toast.success('Deal deleted.');
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete deal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Deals"
        description="Track sales opportunities, weighted forecast value, expected closing dates, and win rates."
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Deal
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Pipeline" value={formatCompactCurrency(stats.totalPipeline, currency)} meta="Open opportunities" icon={Briefcase} accent="primary" />
        <StatCard label="Weighted Pipeline" value={formatCompactCurrency(stats.weightedPipeline, currency)} meta="Value × probability" icon={TrendingUp} accent="secondary" />
        <StatCard label="Won Revenue" value={formatCompactCurrency(stats.wonRevenue, currency)} meta={`${stats.convPct}% win conversion`} icon={DollarSign} accent="success" />
        <StatCard label="Lost Deal Value" value={formatCompactCurrency(stats.lostValue, currency)} meta="Closed Lost total" icon={DollarSign} accent="danger" />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deal, company, contact, owner..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30"
          />
        </div>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]"
        >
          <option value="All">All stages</option>
          {DEAL_STAGES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No deals yet"
          description="Create your first sales deal or convert a qualified lead to begin forecasting revenue."
          actionLabel={canWrite ? 'New Deal' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Deal</th>
                  <th className="py-3 px-4">Account / Contact</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4 text-right">Value</th>
                  <th className="py-3 px-4 text-right">Prob.</th>
                  <th className="py-3 px-4">Close Date</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46] text-sm">
                {filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-medium text-[#172033] dark:text-white">
                      {d.title}
                      <DemoMarker isDemo={d.isDemo} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div>{d.companyName || '—'}</div>
                      <div className="text-slate-400">{d.contactName || ''}</div>
                    </td>
                    <td className="py-3 px-4"><StatusText label={d.stage} /></td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatCurrency(d.value, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {d.probability}%
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {d.expectedCloseDate || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {d.ownerName || '—'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canWrite && (
                        <div className="inline-flex gap-1">
                          <button type="button" onClick={() => openEdit(d)} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(d)} className="p-1.5 rounded-md text-slate-500 hover:text-[#E65353] hover:bg-rose-50 dark:hover:bg-rose-950/30">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Deal' : 'New Deal'} maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Deal Title *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Deal Value ({currency})</label>
              <input type="number" min={0} value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Stage</label>
              <select
                value={form.stage}
                onChange={(e) => {
                  const stage = e.target.value as DealStage;
                  setForm({ ...form, stage, probability: STAGE_PROBABILITY[stage] });
                }}
                className={inputCls}
              >
                {DEAL_STAGES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Probability (%)</label>
              <input type="number" min={0} max={100} value={form.probability} onChange={(e) => setForm({ ...form, probability: Number(e.target.value) })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Expected Close Date</label>
              <input type="date" value={form.expectedCloseDate} onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Company</label>
              <select value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value })} className={inputCls}>
                <option value="">None</option>
                {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Contact</label>
              <select value={form.contactId} onChange={(e) => setForm({ ...form, contactId: e.target.value })} className={inputCls}>
                <option value="">None</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })} className={inputCls}>
                {(['Low', 'Medium', 'High', 'Urgent'] as PriorityLevel[]).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Deal Owner</label>
              <select value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })} className={inputCls}>
                {members.length === 0 && <option value={account?.uid || ''}>{account?.displayName || 'Me'}</option>}
                {members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Notes</label>
            <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Deal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete deal?"
        message={`Permanently delete "${deleteTarget?.title || ''}"?`}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
