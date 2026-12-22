import { useMemo, useState, type FormEvent } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, isOverdueDate, truncate } from '../lib/utils';
import type { Meeting, MeetingKind, MeetingStatus } from '../types/crm';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function CalendarPage() {
  const { account } = useAuth();
  const { meetings, tasks, addItem, patchItem, removeItem, refreshAll } = useCrmData();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [cursor, setCursor] = useState(new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Meeting | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    kind: 'Meeting' as MeetingKind,
    date: format(new Date(), 'yyyy-MM-dd'),
    startTime: '10:00',
    endTime: '10:45',
    location: 'Video Conference',
    participants: '',
    relatedName: '',
    status: 'Scheduled' as MeetingStatus,
    notes: '',
  });

  const openCreate = (dateStr?: string) => {
    setEditing(null);
    setForm({
      title: '',
      kind: 'Meeting',
      date: dateStr || format(cursor, 'yyyy-MM-dd'),
      startTime: '10:00',
      endTime: '10:45',
      location: 'Video Conference',
      participants: '',
      relatedName: '',
      status: 'Scheduled',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (m: Meeting) => {
    setEditing(m);
    setForm({
      title: m.title,
      kind: m.kind,
      date: m.date,
      startTime: m.startTime,
      endTime: m.endTime || '',
      location: m.location || '',
      participants: (m.participants || []).join(', '),
      relatedName: m.relatedName || '',
      status: m.status,
      notes: m.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: truncate(form.title.trim(), 160),
        kind: form.kind,
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        location: truncate(form.location, 200),
        participants: form.participants
          .split(',')
          .map((p) => truncate(p.trim(), 60))
          .filter(Boolean)
          .slice(0, 15),
        relatedType: '',
        relatedId: editing?.relatedId || '',
        relatedName: truncate(form.relatedName, 140),
        status: form.status,
        notes: truncate(form.notes, 1500),
        ownerId: editing?.ownerId || account?.uid || '',
        ownerName: editing?.ownerName || account?.displayName || '',
      };
      if (editing) {
        await patchItem('meetings', editing.id, payload);
        toast.success('Meeting updated.');
      } else {
        await addItem('meetings', 'mtg', { ...payload, isDemo: false });
        toast.success('Meeting scheduled.');
      }
      setModalOpen(false);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save meeting.');
    } finally {
      setSaving(false);
    }
  };

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor));
    const end = endOfWeek(endOfMonth(cursor));
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [cursor]);

  const meetingsOn = (day: Date) =>
    meetings.filter((m) => {
      try {
        return isSameDay(parseISO(m.date), day);
      } catch {
        return false;
      }
    });

  const overdueFollowups = tasks.filter(
    (t) => t.status === 'Overdue' || isOverdueDate(t.dueDate, t.status)
  );

  return (
    <div>
      <PageHeader
        title="Calendar & Meetings"
        description="Schedule meetings, discovery calls, demos, and follow-up reminders."
        actions={
          <>
            <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-lg">
              {(['month', 'week', 'day'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize ${
                    view === v ? 'bg-[#635BFF] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            {canWrite && (
              <button
                type="button"
                onClick={() => openCreate()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Schedule Meeting
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-9 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
              {view === 'month' && format(cursor, 'MMMM yyyy')}
              {view === 'week' && `Week of ${format(startOfWeek(cursor), 'MMM d, yyyy')}`}
              {view === 'day' && format(cursor, 'EEEE, MMM d, yyyy')}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCursor(view === 'month' ? subMonths(cursor, 1) : addDays(cursor, view === 'week' ? -7 : -1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date())}
                className="px-2.5 py-1 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCursor(view === 'month' ? addMonths(cursor, 1) : addDays(cursor, view === 'week' ? 7 : 1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {view === 'month' && (
            <div className="grid grid-cols-7 border-collapse">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-2 text-center text-[11px] font-semibold text-slate-400 border-b border-[#E8EAF0] dark:border-[#232C46]">
                  {d}
                </div>
              ))}
              {monthDays.map((day, idx) => {
                const items = meetingsOn(day);
                const inMonth = isSameMonth(day, cursor);
                const today = isSameDay(day, new Date());
                return (
                  <div
                    key={idx}
                    onClick={() => canWrite && openCreate(format(day, 'yyyy-MM-dd'))}
                    className={`min-h-[96px] p-2 border-b border-r border-[#E8EAF0] dark:border-[#232C46] transition-colors ${
                      canWrite ? 'cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40' : ''
                    } ${!inMonth ? 'bg-slate-50/50 dark:bg-[#0B1020]/40 text-slate-400' : ''}`}
                  >
                    <div
                      className={`text-xs font-mono mb-1 ${
                        today
                          ? 'inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#635BFF] text-white font-semibold'
                          : ''
                      }`}
                    >
                      {format(day, 'd')}
                    </div>
                    <div className="space-y-1">
                      {items.slice(0, 2).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(m);
                          }}
                          className="w-full text-left px-1.5 py-0.5 rounded bg-[#635BFF]/10 text-[#635BFF] dark:text-indigo-300 text-[10px] font-medium truncate"
                        >
                          {m.startTime} {m.title}
                        </button>
                      ))}
                      {items.length > 2 && (
                        <div className="text-[10px] text-slate-400 px-1">+{items.length - 2} more</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {view === 'week' && (
            <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-[#E8EAF0] dark:divide-[#232C46]">
              {weekDays.map((day, idx) => {
                const items = meetingsOn(day);
                return (
                  <div key={idx} className="min-h-[220px] p-3">
                    <div className="text-xs font-semibold text-[#172033] dark:text-white mb-2">
                      {format(day, 'EEE d')}
                    </div>
                    <div className="space-y-2">
                      {items.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => openEdit(m)}
                          className="w-full text-left p-2 rounded-lg bg-[#635BFF]/10 text-[#172033] dark:text-white text-xs"
                        >
                          <div className="font-mono text-[10px] text-[#635BFF] dark:text-indigo-300">{m.startTime}</div>
                          <div className="font-medium truncate">{m.title}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {view === 'day' && (
            <div className="p-5 divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
              {meetingsOn(cursor).length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">No meetings scheduled for this day.</div>
              ) : (
                meetingsOn(cursor).map((m) => (
                  <div key={m.id} className="py-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="font-mono text-xs text-[#635BFF] dark:text-indigo-400">{m.startTime} – {m.endTime || '—'} · {m.kind}</div>
                      <div className="text-sm font-semibold text-[#172033] dark:text-white mt-0.5">{m.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{m.location} {m.relatedName ? `· ${m.relatedName}` : ''}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText label={m.status} />
                      {canWrite && (
                        <>
                          <button type="button" onClick={() => openEdit(m)} className="p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(m)} className="p-1.5 text-slate-500 hover:text-[#E65353] rounded">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-4">
            <h3 className="text-xs font-semibold text-[#172033] dark:text-white mb-3">Upcoming Meetings</h3>
            <div className="space-y-3">
              {meetings.filter((m) => m.status === 'Scheduled').slice(0, 5).length === 0 ? (
                <p className="text-xs text-slate-400">No upcoming meetings.</p>
              ) : (
                meetings
                  .filter((m) => m.status === 'Scheduled')
                  .slice(0, 5)
                  .map((m) => (
                    <button key={m.id} type="button" onClick={() => openEdit(m)} className="block w-full text-left pb-3 border-b last:border-b-0 border-[#E8EAF0] dark:border-[#232C46]">
                      <div className="text-xs font-semibold text-[#172033] dark:text-white truncate">{m.title}</div>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5 tabular-nums">{m.date} · {m.startTime}</div>
                    </button>
                  ))
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-4">
            <h3 className="text-xs font-semibold text-[#E65353] mb-3">Overdue Follow-ups ({overdueFollowups.length})</h3>
            <div className="space-y-2.5">
              {overdueFollowups.length === 0 ? (
                <p className="text-xs text-slate-400">No overdue items.</p>
              ) : (
                overdueFollowups.slice(0, 5).map((t) => (
                  <div key={t.id} className="text-xs pb-2 border-b last:border-b-0 border-[#E8EAF0] dark:border-[#232C46]">
                    <div className="font-medium text-[#172033] dark:text-white">{t.title}</div>
                    <div className="font-mono text-[10px] text-[#E65353] mt-0.5">Due {t.dueDate}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Meeting' : 'Schedule Meeting'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Type</label>
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as MeetingKind })} className={inputCls}>
                {(['Meeting', 'Call', 'Demo', 'Reminder'] as MeetingKind[]).map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as MeetingStatus })} className={inputCls}>
                {(['Scheduled', 'Completed', 'Cancelled'] as MeetingStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Date</label>
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Start</label>
                <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">End</label>
                <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Location / Link</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Linked Customer / Deal</label>
              <input value={form.relatedName} onChange={(e) => setForm({ ...form, relatedName: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Participants (comma separated)</label>
            <input value={form.participants} onChange={(e) => setForm({ ...form, participants: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
          </div>
          <div className="flex items-center justify-between pt-2">
            {editing && canWrite ? (
              <button type="button" onClick={() => { setModalOpen(false); setDeleteTarget(editing); }} className="text-xs font-medium text-[#E65353] hover:underline">
                Delete meeting
              </button>
            ) : <span />}
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">
                {saving ? 'Saving...' : 'Save Meeting'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete meeting?"
        message={`Remove "${deleteTarget?.title || ''}" from the calendar?`}
        loading={saving}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setSaving(true);
          await removeItem('meetings', deleteTarget.id);
          setDeleteTarget(null);
          setSaving(false);
          toast.success('Meeting removed.');
          await refreshAll();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
