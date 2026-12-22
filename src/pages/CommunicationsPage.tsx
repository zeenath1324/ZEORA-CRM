import { useState, type FormEvent } from 'react';
import { Copy, Info, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, formatDate, truncate } from '../lib/utils';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function CommunicationsPage() {
  const { account } = useAuth();
  const { activities, templates, addItem, removeItem, refreshAll } = useCrmData();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [tab, setTab] = useState<'history' | 'templates'>('history');
  const [tplOpen, setTplOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [tplForm, setTplForm] = useState({ name: '', channel: 'Email' as 'Email' | 'Call Script' | 'Follow-up', subject: '', body: '' });
  const [logForm, setLogForm] = useState({ type: 'Email' as 'Email' | 'Call' | 'Meeting' | 'Follow-up', relatedName: '', subject: '', details: '' });
  const [saving, setSaving] = useState(false);

  const commHistory = activities.filter((a) => ['Email', 'Call', 'Meeting', 'Follow-up'].includes(a.type));

  const saveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!tplForm.name.trim() || !tplForm.body.trim()) return;
    setSaving(true);
    try {
      await addItem('comm_templates', 'tpl', {
        name: truncate(tplForm.name.trim(), 120),
        channel: tplForm.channel,
        subject: truncate(tplForm.subject, 180),
        body: truncate(tplForm.body, 2500),
      });
      setTplOpen(false);
      setTplForm({ name: '', channel: 'Email', subject: '', body: '' });
      toast.success('Communication template saved.');
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  const saveCommLog = async (e: FormEvent) => {
    e.preventDefault();
    if (!logForm.subject.trim()) return;
    setSaving(true);
    try {
      await addItem('activities', 'act', {
        type: logForm.type,
        subject: truncate(logForm.subject.trim(), 180),
        details: truncate(logForm.details, 2500),
        relatedType: 'Contact',
        relatedId: '',
        relatedName: truncate(logForm.relatedName, 140),
        outcome: 'Recorded in CRM',
        occurredAt: new Date().toISOString(),
        performedBy: account?.uid || '',
        performedByName: account?.displayName || '',
        isDemo: false,
      });
      setLogOpen(false);
      setLogForm({ type: 'Email', relatedName: '', subject: '', details: '' });
      toast.success('Communication record logged.');
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Communications"
        description="Maintain call logs, email records, meeting summaries, and reusable outreach templates."
        actions={
          canWrite ? (
            <>
              <button
                type="button"
                onClick={() => setTplOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#131A2E]"
              >
                <Plus className="w-3.5 h-3.5" />
                New Template
              </button>
              <button
                type="button"
                onClick={() => setLogOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Communication
              </button>
            </>
          ) : undefined
        }
      />

      <div className="mb-5 px-4 py-3 rounded-xl bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <Info className="w-4 h-4 text-[#2878F0] shrink-0 mt-0.5" />
        <span>
          No external email provider (SMTP / SendGrid / Gmail API) is connected yet. Logging an email creates a CRM interaction record only and does <strong>not</strong> dispatch an outbound email.
        </span>
      </div>

      <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-lg mb-4">
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${tab === 'history' ? 'bg-[#635BFF] text-white' : 'text-slate-600 dark:text-slate-300'}`}
        >
          Interaction History ({commHistory.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('templates')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${tab === 'templates' ? 'bg-[#635BFF] text-white' : 'text-slate-600 dark:text-slate-300'}`}
        >
          Templates ({templates.length})
        </button>
      </div>

      {tab === 'history' ? (
        commHistory.length === 0 ? (
          <EmptyState
            title="No communications logged"
            description="Record customer calls, meetings, and email summaries to keep your team aligned."
            actionLabel={canWrite ? 'Log Communication' : undefined}
            onAction={canWrite ? () => setLogOpen(true) : undefined}
          />
        ) : (
          <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
            {commHistory.map((a) => (
              <div key={a.id} className="px-5 py-4">
                <div className="text-xs font-semibold text-[#635BFF] dark:text-indigo-400">
                  {a.type} {a.relatedName ? `· ${a.relatedName}` : ''}
                </div>
                <div className="text-sm font-semibold text-[#172033] dark:text-white mt-0.5">{a.subject}</div>
                {a.details && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{a.details}</p>}
                <div className="text-[11px] text-slate-400 mt-1.5">{a.performedByName} · {formatDate(a.occurredAt || a.createdAt, 'MMM d, yyyy · h:mm a')}</div>
              </div>
            ))}
          </div>
        )
      ) : templates.length === 0 ? (
        <EmptyState
          title="No communication templates"
          description="Create reusable email drafts and discovery call scripts for your sales team."
          actionLabel={canWrite ? 'Create Template' : undefined}
          onAction={canWrite ? () => setTplOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((t) => (
            <div key={t.id} className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-[#635BFF] dark:text-indigo-400">{t.channel}</div>
                    <h3 className="text-sm font-semibold text-[#172033] dark:text-white mt-0.5">{t.name}</h3>
                  </div>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={async () => {
                        await removeItem('comm_templates', t.id);
                        toast.success('Template deleted.');
                        await refreshAll();
                      }}
                      className="p-1 text-slate-400 hover:text-[#E65353]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {t.subject && <div className="text-xs text-slate-500 mt-2">Subject: {t.subject}</div>}
                <pre className="mt-2 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap font-sans leading-relaxed">{t.body}</pre>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(t.body);
                  toast.success('Template copied to clipboard.');
                }}
                className="self-start inline-flex items-center gap-1.5 text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy template
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={logOpen} onClose={() => setLogOpen(false)} title="Log Communication Record">
        <form onSubmit={saveCommLog} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Channel</label>
              <select value={logForm.type} onChange={(e) => setLogForm({ ...logForm, type: e.target.value as 'Email' | 'Call' | 'Meeting' | 'Follow-up' })} className={inputCls}>
                <option value="Email">Email (Record Only)</option>
                <option value="Call">Call</option>
                <option value="Meeting">Meeting</option>
                <option value="Follow-up">Follow-up</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Contact / Customer</label>
              <input value={logForm.relatedName} onChange={(e) => setLogForm({ ...logForm, relatedName: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Subject *</label>
            <input required value={logForm.subject} onChange={(e) => setLogForm({ ...logForm, subject: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Summary / Notes</label>
            <textarea rows={4} value={logForm.details} onChange={(e) => setLogForm({ ...logForm, details: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLogOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">Save Record</button>
          </div>
        </form>
      </Modal>

      <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="Create Template">
        <form onSubmit={saveTemplate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Template Name *</label>
              <input required value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Channel</label>
              <select value={tplForm.channel} onChange={(e) => setTplForm({ ...tplForm, channel: e.target.value as 'Email' | 'Call Script' | 'Follow-up' })} className={inputCls}>
                <option value="Email">Email</option>
                <option value="Call Script">Call Script</option>
                <option value="Follow-up">Follow-up</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Subject</label>
            <input value={tplForm.subject} onChange={(e) => setTplForm({ ...tplForm, subject: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Body *</label>
            <textarea required rows={5} value={tplForm.body} onChange={(e) => setTplForm({ ...tplForm, body: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTplOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">Save Template</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
