import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { DemoMarker } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, formatDate, truncate } from '../lib/utils';
import type { ActivityType } from '../types/crm';

const TYPES: ActivityType[] = ['Call', 'Meeting', 'Email', 'Follow-up', 'Note', 'Other'];
const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function ActivitiesPage() {
  const { account } = useAuth();
  const { activities, loading, addItem, removeItem, refreshAll } = useCrmData();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [typeFilter, setTypeFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    type: 'Call' as ActivityType,
    subject: '',
    details: '',
    relatedType: 'Contact',
    relatedName: '',
    outcome: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities
      .filter((a) => (typeFilter === 'All' ? true : a.type === typeFilter))
      .filter((a) => !q || [a.subject, a.details, a.relatedName, a.performedByName].some((v) => (v || '').toLowerCase().includes(q)));
  }, [activities, typeFilter, search]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) return;
    setSaving(true);
    try {
      await addItem('activities', 'act', {
        type: form.type,
        subject: truncate(form.subject.trim(), 180),
        details: truncate(form.details, 2500),
        relatedType: truncate(form.relatedType, 30),
        relatedId: '',
        relatedName: truncate(form.relatedName, 140),
        outcome: truncate(form.outcome, 80),
        occurredAt: new Date().toISOString(),
        performedBy: account?.uid || '',
        performedByName: account?.displayName || '',
        isDemo: false,
      });
      setModalOpen(false);
      setForm({ type: 'Call', subject: '', details: '', relatedType: 'Contact', relatedName: '', outcome: '' });
      toast.success('Activity logged.');
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to log activity.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Activities"
        description="Chronological customer interaction timeline across calls, meetings, emails, follow-ups, and notes."
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Activity
            </button>
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search timeline..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]"
        >
          <option value="All">All types</option>
          {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No activities recorded"
          description="Log customer calls, emails, follow-ups, and notes to maintain a unified CRM timeline."
          actionLabel={canWrite ? 'Log First Activity' : undefined}
          onAction={canWrite ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
          {filtered.map((a) => (
            <div key={a.id} className="px-5 py-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#635BFF] dark:text-indigo-400">
                  {a.type}
                  {a.relatedName ? ` · ${a.relatedType}: ${a.relatedName}` : ''}
                  {a.outcome ? ` · ${a.outcome}` : ''}
                  <DemoMarker isDemo={a.isDemo} />
                </div>
                <div className="text-sm font-semibold text-[#172033] dark:text-white mt-0.5">{a.subject}</div>
                {a.details && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{a.details}</p>
                )}
                <div className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                  {a.performedByName || 'Team member'} · {formatDate(a.occurredAt || a.createdAt, 'MMM d, yyyy · h:mm a')}
                </div>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={async () => {
                    await removeItem('activities', a.id);
                    toast.success('Activity removed.');
                    await refreshAll();
                  }}
                  className="p-1.5 rounded-md text-slate-400 hover:text-[#E65353]"
                  aria-label="Delete activity"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Activity">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as ActivityType })} className={inputCls}>
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Outcome</label>
              <input value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} placeholder="Positive / Follow-up" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Related Type</label>
              <select value={form.relatedType} onChange={(e) => setForm({ ...form, relatedType: e.target.value })} className={inputCls}>
                <option value="Contact">Contact</option>
                <option value="Lead">Lead</option>
                <option value="Company">Company</option>
                <option value="Deal">Deal</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Related Record</label>
              <input value={form.relatedName} onChange={(e) => setForm({ ...form, relatedName: e.target.value })} placeholder="Customer or deal name" className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Subject *</label>
            <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Details</label>
            <textarea rows={3} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">
              {saving ? 'Logging...' : 'Save Activity'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
