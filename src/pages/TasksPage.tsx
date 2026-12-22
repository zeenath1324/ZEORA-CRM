import { useMemo, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, isOverdueDate, truncate } from '../lib/utils';
import type { PriorityLevel, Task, TaskStatus } from '../types/crm';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

const emptyForm = {
  title: '',
  description: '',
  dueDate: '',
  priority: 'Medium' as PriorityLevel,
  status: 'Pending' as TaskStatus,
  assignedTo: '',
  relatedType: 'Lead',
  relatedName: '',
};

export function TasksPage() {
  const { account } = useAuth();
  const { tasks, members, loading, addItem, patchItem, removeItem, refreshAll } = useCrmData();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [saving, setSaving] = useState(false);

  const enriched = useMemo(() => {
    return tasks.map((t) => ({
      ...t,
      effectiveStatus: (t.status !== 'Completed' && isOverdueDate(t.dueDate, t.status)
        ? 'Overdue'
        : t.status) as TaskStatus,
    }));
  }, [tasks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched
      .filter((t) => (statusFilter === 'All' ? true : t.effectiveStatus === statusFilter))
      .filter((t) => !q || [t.title, t.relatedName, t.assignedName].some((v) => (v || '').toLowerCase().includes(q)));
  }, [enriched, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, assignedTo: account?.uid || '' });
    setModalOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditing(t);
    setForm({
      title: t.title,
      description: t.description || '',
      dueDate: t.dueDate || '',
      priority: t.priority,
      status: t.status,
      assignedTo: t.assignedTo || account?.uid || '',
      relatedType: t.relatedType || 'Lead',
      relatedName: t.relatedName || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const owner = members.find((m) => m.uid === form.assignedTo);
      const payload = {
        title: truncate(form.title.trim(), 180),
        description: truncate(form.description, 1500),
        dueDate: truncate(form.dueDate, 40),
        priority: form.priority,
        status: form.status,
        assignedTo: truncate(form.assignedTo || account?.uid || '', 128),
        assignedName: truncate(owner?.displayName || account?.displayName || '', 100),
        relatedType: truncate(form.relatedType, 30),
        relatedId: editing?.relatedId || '',
        relatedName: truncate(form.relatedName, 140),
      };
      if (editing) {
        await patchItem('tasks', editing.id, payload);
        toast.success('Task updated.');
      } else {
        await addItem('tasks', 'task', { ...payload, isDemo: false });
        toast.success('Task created.');
      }
      setModalOpen(false);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };

  const toggleComplete = async (t: Task) => {
    if (!canWrite) return;
    const next: TaskStatus = t.status === 'Completed' ? 'Pending' : 'Completed';
    await patchItem('tasks', t.id, { status: next });
    toast.success(next === 'Completed' ? 'Task completed.' : 'Task reopened.');
    await refreshAll();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await removeItem('tasks', deleteTarget.id);
      setDeleteTarget(null);
      toast.success('Task deleted.');
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Tasks"
        description="Manage follow-ups, reminders, and action items across leads, contacts, and deals."
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Task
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
            placeholder="Search tasks..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-lg overflow-x-auto">
          {['All', 'Pending', 'In Progress', 'Completed', 'Overdue'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                statusFilter === s
                  ? 'bg-[#635BFF] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No tasks in this view"
          description="Create tasks to stay ahead of customer follow-ups and contract milestones."
          actionLabel={canWrite ? 'New Task' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
          {filtered.map((t) => (
            <div key={t.id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  disabled={!canWrite}
                  onClick={() => void toggleComplete(t)}
                  className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                    t.status === 'Completed'
                      ? 'bg-[#16A36A] border-[#16A36A] text-white'
                      : 'border-slate-300 dark:border-slate-600 hover:border-[#635BFF]'
                  }`}
                  aria-label="Toggle task completion"
                >
                  {t.status === 'Completed' && <Check className="w-3.5 h-3.5" />}
                </button>
                <div className="min-w-0">
                  <div
                    className={`text-sm font-medium ${
                      t.status === 'Completed'
                        ? 'line-through text-slate-400'
                        : 'text-[#172033] dark:text-white'
                    }`}
                  >
                    {t.title}
                    <DemoMarker isDemo={t.isDemo} />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.relatedName ? `${t.relatedType}: ${t.relatedName} · ` : ''}
                    {t.assignedName || 'Unassigned'}
                    {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="hidden sm:inline"><StatusText label={t.priority} /></span>
                <StatusText label={t.effectiveStatus} />
                {canWrite && (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(t)} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(t)} className="p-1.5 rounded-md text-slate-500 hover:text-[#E65353]">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Task' : 'New Task'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Task Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Due Date</label>
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })} className={inputCls}>
                {(['Low', 'Medium', 'High', 'Urgent'] as PriorityLevel[]).map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })} className={inputCls}>
                {(['Pending', 'In Progress', 'Completed', 'Overdue'] as TaskStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Assignee</label>
              <select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} className={inputCls}>
                {members.length === 0 && <option value={account?.uid || ''}>{account?.displayName || 'Me'}</option>}
                {members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Related Entity Type</label>
              <select value={form.relatedType} onChange={(e) => setForm({ ...form, relatedType: e.target.value })} className={inputCls}>
                <option value="Lead">Lead</option>
                <option value="Contact">Contact</option>
                <option value="Deal">Deal</option>
                <option value="Company">Company</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Related Record Name</label>
              <input value={form.relatedName} onChange={(e) => setForm({ ...form, relatedName: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete task?"
        message={`Remove "${deleteTarget?.title || ''}" permanently?`}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
