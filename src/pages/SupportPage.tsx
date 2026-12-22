import { useMemo, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCircle2, LifeBuoy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, StatCard, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, truncate } from '../lib/utils';
import type { PriorityLevel, Ticket, TicketStatus } from '../types/crm';

const STATUSES: TicketStatus[] = ['Open', 'In Progress', 'Waiting', 'Resolved', 'Closed'];
const CATEGORIES = ['General', 'Onboarding', 'Billing', 'Permissions', 'Technical', 'Feature Request'];
const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function SupportPage() {
  const { account } = useAuth();
  const { tickets, contacts, members, loading, addItem, patchItem, removeItem, refreshAll, runAutomations } = useCrmData();
  const { theme } = useTheme();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Ticket | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Ticket | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    subject: '',
    description: '',
    category: 'General',
    priority: 'Medium' as PriorityLevel,
    status: 'Open' as TicketStatus,
    contactId: '',
    assignedTo: '',
    internalComments: '',
    resolutionNotes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets
      .filter((t) => (statusFilter === 'All' ? true : t.status === statusFilter))
      .filter((t) => !q || [t.subject, t.ticketCode, t.contactName, t.category].some((v) => (v || '').toLowerCase().includes(q)));
  }, [tickets, search, statusFilter]);

  const statusChart = useMemo(
    () => STATUSES.map((s) => ({ status: s, count: tickets.filter((t) => t.status === s).length })),
    [tickets]
  );

  const openCount = tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length;
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length;

  const openCreate = () => {
    setEditing(null);
    setForm({
      subject: '',
      description: '',
      category: 'General',
      priority: 'Medium',
      status: 'Open',
      contactId: '',
      assignedTo: account?.uid || '',
      internalComments: '',
      resolutionNotes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: Ticket) => {
    setEditing(t);
    setForm({
      subject: t.subject,
      description: t.description || '',
      category: t.category || 'General',
      priority: t.priority,
      status: t.status,
      contactId: t.contactId || '',
      assignedTo: t.assignedTo || account?.uid || '',
      internalComments: t.internalComments || '',
      resolutionNotes: t.resolutionNotes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) return;
    setSaving(true);
    try {
      const contact = contacts.find((c) => c.id === form.contactId);
      const agent = members.find((m) => m.uid === form.assignedTo);
      const payload = {
        ticketCode: editing?.ticketCode || `TK-${Math.floor(100 + Math.random() * 900)}`,
        subject: truncate(form.subject.trim(), 180),
        description: truncate(form.description, 2500),
        category: truncate(form.category, 60),
        priority: form.priority,
        status: form.status,
        contactId: truncate(form.contactId, 128),
        contactName: truncate(contact?.fullName || editing?.contactName || '', 140),
        assignedTo: truncate(form.assignedTo || account?.uid || '', 128),
        assignedName: truncate(agent?.displayName || account?.displayName || '', 100),
        internalComments: truncate(form.internalComments, 2000),
        resolutionNotes: truncate(form.resolutionNotes, 2000),
      };
      if (editing) {
        await patchItem('tickets', editing.id, payload);
        toast.success('Ticket updated.');
      } else {
        const id = await addItem('tickets', 'tkt', { ...payload, isDemo: false });
        await runAutomations('ticket.created', form.subject, id);
        toast.success('Support ticket created.');
      }
      setModalOpen(false);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save ticket.');
    } finally {
      setSaving(false);
    }
  };

  const isDark = theme === 'dark';

  return (
    <div>
      <PageHeader
        title="Customer Support"
        description="Track customer tickets, agent assignments, internal notes, and resolution analytics."
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              New Ticket
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6">
        <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-4">
          <StatCard label="Active Tickets" value={String(openCount)} meta="Open & in progress" icon={LifeBuoy} accent="primary" />
          <StatCard label="Resolved / Closed" value={String(resolvedCount)} meta={`${tickets.length} total logged`} icon={CheckCircle2} accent="success" />
        </div>
        <div className="lg:col-span-8 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#172033] dark:text-white mb-3">Tickets by Status</h3>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChart}>
                <CartesianGrid stroke={isDark ? '#232C46' : '#E8EAF0'} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="status" tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: isDark ? '#131A2E' : '#FFFFFF', border: `1px solid ${isDark ? '#232C46' : '#E8EAF0'}`, borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Tickets" fill="#2878F0" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tickets..." className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]">
          <option value="All">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No support tickets"
          description="Create tickets to track onboarding questions, billing issues, and customer requests."
          actionLabel={canWrite ? 'New Ticket' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Ticket</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46] text-sm">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#172033] dark:text-white">
                        {t.subject}
                        <DemoMarker isDemo={t.isDemo} />
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">{t.ticketCode}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{t.contactName || '—'}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{t.category || 'General'}</td>
                    <td className="py-3 px-4"><StatusText label={t.priority} /></td>
                    <td className="py-3 px-4"><StatusText label={t.status} /></td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{t.assignedName || 'Unassigned'}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canWrite && (
                        <div className="inline-flex gap-1">
                          <button type="button" onClick={() => openEdit(t)} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(t)} className="p-1.5 rounded-md text-slate-500 hover:text-[#E65353]">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Update Ticket' : 'Create Support Ticket'} maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Subject *</label>
            <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })} className={inputCls}>
                {(['Low', 'Medium', 'High', 'Urgent'] as PriorityLevel[]).map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TicketStatus })} className={inputCls}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Customer</label>
              <select value={form.contactId} onChange={(e) => setForm({ ...form, contactId: e.target.value })} className={inputCls}>
                <option value="">Select contact...</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Assigned Agent</label>
              <select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} className={inputCls}>
                {members.length === 0 && <option value={account?.uid || ''}>{account?.displayName || 'Me'}</option>}
                {members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Internal Comments</label>
            <textarea rows={2} value={form.internalComments} onChange={(e) => setForm({ ...form, internalComments: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Resolution Notes</label>
            <textarea rows={2} value={form.resolutionNotes} onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">Save Ticket</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete ticket?"
        message={`Delete ${deleteTarget?.ticketCode || ''} permanently?`}
        loading={saving}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setSaving(true);
          await removeItem('tickets', deleteTarget.id);
          setDeleteTarget(null);
          setSaving(false);
          toast.success('Ticket deleted.');
          await refreshAll();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
