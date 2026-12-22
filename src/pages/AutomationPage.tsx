import { useState, type FormEvent } from 'react';
import { Info, Play, Plus, Trash2 } from 'lucide-react';
import { StatusText } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { formatDate, isAdminRole, truncate } from '../lib/utils';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

const TRIGGERS = [
  { id: 'lead.created', label: 'When a new lead is created' },
  { id: 'lead.qualified', label: 'When a lead becomes Qualified' },
  { id: 'deal.won', label: 'When a deal moves to Closed Won' },
  { id: 'ticket.created', label: 'When a support ticket is created' },
  { id: 'task.overdue', label: 'When a task becomes overdue' },
];

const ACTIONS = [
  { id: 'create_task', label: 'Create a follow-up task' },
  { id: 'create_notification', label: 'Send an in-app notification' },
];

export function AutomationPage() {
  const { account } = useAuth();
  const { automationRules, automationLogs, addItem, patchItem, removeItem, refreshAll, runAutomations } = useCrmData();
  const toast = useToast();
  const isAdmin = isAdminRole(account?.role);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    trigger: 'lead.qualified',
    conditionField: 'status',
    conditionValue: 'Qualified',
    actionType: 'create_task',
    actionSummary: 'Creates a High-priority follow-up task due in 2 days.',
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await addItem('automation_rules', 'rule', {
        name: truncate(form.name.trim(), 140),
        trigger: form.trigger,
        conditionField: truncate(form.conditionField, 60),
        conditionValue: truncate(form.conditionValue, 120),
        actionType: form.actionType,
        actionSummary: truncate(form.actionSummary, 240),
        enabled: true,
        runCount: 0,
      });
      setModalOpen(false);
      setForm({
        name: '',
        trigger: 'lead.qualified',
        conditionField: 'status',
        conditionValue: 'Qualified',
        actionType: 'create_task',
        actionSummary: 'Creates a High-priority follow-up task due in 2 days.',
      });
      toast.success('Automation rule created.');
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Automation Engine"
        description="Configure event-driven CRM workflows and inspect execution history."
        actions={
          isAdmin ? (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white">
              <Plus className="w-3.5 h-3.5" />
              New Rule
            </button>
          ) : undefined
        }
      />

      <div className="mb-5 px-4 py-3 rounded-xl bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <Info className="w-4 h-4 text-[#2878F0] shrink-0 mt-0.5" />
        <span>
          Event-driven rules execute live when records are created or updated in your session (e.g., qualifying a lead, winning a deal, opening a ticket). Scheduled offline reminders require deploying backend Cloud Functions.
        </span>
      </div>

      <div className="mb-6">
        <h2 className="text-sm font-semibold text-[#172033] dark:text-white mb-3">
          Workflow Rules ({automationRules.length})
        </h2>
        {automationRules.length === 0 ? (
          <EmptyState
            title="No automation rules yet"
            description="Automate repetitive follow-ups and deal-won notifications for your team."
            actionLabel={isAdmin ? 'Create First Rule' : undefined}
            onAction={isAdmin ? () => setModalOpen(true) : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {automationRules.map((r) => (
              <div key={r.id} className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#172033] dark:text-white">{r.name}</h3>
                      <div className="font-mono text-[11px] text-[#635BFF] dark:text-indigo-400 mt-1">
                        {r.trigger} → {r.actionType}
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={r.enabled}
                        disabled={!isAdmin}
                        onChange={async () => {
                          await patchItem('automation_rules', r.id, { enabled: !r.enabled });
                          toast.success(r.enabled ? 'Rule disabled.' : 'Rule enabled.');
                          await refreshAll();
                        }}
                      />
                      <span>{r.enabled ? 'On' : 'Off'}</span>
                    </label>
                  </div>
                  {r.actionSummary && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{r.actionSummary}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#E8EAF0] dark:border-[#232C46] text-xs">
                  <span className="font-mono text-slate-400 tabular-nums">{r.runCount || 0} runs</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!r.enabled}
                      onClick={async () => {
                        await runAutomations(r.trigger, 'Manual Test Trigger', r.id);
                        toast.success(`Tested "${r.name}".`);
                        await refreshAll();
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#635BFF] disabled:opacity-40"
                    >
                      <Play className="w-3.5 h-3.5" /> Test run
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          await removeItem('automation_rules', r.id);
                          toast.success('Rule deleted.');
                          await refreshAll();
                        }}
                        className="p-1 text-slate-400 hover:text-[#E65353]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46]">
          <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
            Execution History ({automationLogs.length})
          </h2>
        </div>
        {automationLogs.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">No rule executions logged yet.</div>
        ) : (
          <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {automationLogs.slice(0, 25).map((log) => (
              <div key={log.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-[#172033] dark:text-white truncate">{log.ruleName}</div>
                  <div className="text-slate-500 truncate">{log.message || log.triggerEvent}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusText label={log.status} />
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">{formatDate(log.createdAt, 'MMM d, h:mm a')}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Automation Rule">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Rule Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Trigger Event</label>
            <select value={form.trigger} onChange={(e) => setForm({ ...form, trigger: e.target.value })} className={inputCls}>
              {TRIGGERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Action</label>
            <select value={form.actionType} onChange={(e) => setForm({ ...form, actionType: e.target.value })} className={inputCls}>
              {ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <input value={form.actionSummary} onChange={(e) => setForm({ ...form, actionSummary: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">Create Rule</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
