import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Drawer, Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import {
  canWriteCRM,
  exportToCsv,
  formatCurrency,
  formatDate,
  parseCsvText,
  truncate,
} from '../lib/utils';
import type { Contact, ContactStatus } from '../types/crm';

const STATUS_LIST: ContactStatus[] = ['Active', 'Prospect', 'Customer', 'Inactive'];

const emptyForm = {
  fullName: '',
  email: '',
  phone: '',
  companyId: '',
  companyName: '',
  designation: '',
  address: '',
  website: '',
  linkedin: '',
  tagsText: '',
  status: 'Active' as ContactStatus,
  followUpDate: '',
  notes: '',
};

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function ContactsPage() {
  const { account } = useAuth();
  const {
    contacts,
    companies,
    deals,
    activities,
    currency,
    loading,
    addItem,
    patchItem,
    removeItem,
    refreshAll,
  } = useCrmData();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const canWrite = canWriteCRM(account?.role);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [detail, setDetail] = useState<Contact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts
      .filter((c) => (statusFilter === 'All' ? true : c.status === statusFilter))
      .filter((c) => {
        if (!q) return true;
        return [c.fullName, c.email, c.companyName, c.designation, ...(c.tags || [])].some((v) =>
          (v || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [contacts, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c: Contact) => {
    setEditing(c);
    setForm({
      fullName: c.fullName,
      email: c.email || '',
      phone: c.phone || '',
      companyId: c.companyId || '',
      companyName: c.companyName || '',
      designation: c.designation || '',
      address: c.address || '',
      website: c.website || '',
      linkedin: c.linkedin || '',
      tagsText: (c.tags || []).join(', '),
      status: c.status,
      followUpDate: c.followUpDate || '',
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      toast.error('Full name is required.');
      return;
    }
    setSaving(true);
    try {
      const selectedCo = companies.find((co) => co.id === form.companyId);
      const tags = form.tagsText
        .split(',')
        .map((t) => truncate(t.trim(), 40))
        .filter(Boolean)
        .slice(0, 15);
      const payload = {
        fullName: truncate(form.fullName.trim(), 140),
        email: truncate(form.email.trim(), 200),
        phone: truncate(form.phone.trim(), 40),
        companyId: truncate(form.companyId, 128),
        companyName: truncate(selectedCo?.name || form.companyName.trim(), 120),
        designation: truncate(form.designation.trim(), 100),
        address: truncate(form.address.trim(), 240),
        website: truncate(form.website.trim(), 200),
        linkedin: truncate(form.linkedin.trim(), 200),
        tags,
        assignedTo: editing?.assignedTo || account?.uid || '',
        assignedName: editing?.assignedName || account?.displayName || '',
        status: form.status,
        followUpDate: truncate(form.followUpDate, 40),
        notes: truncate(form.notes, 2000),
      };
      if (editing) {
        await patchItem('contacts', editing.id, payload);
        toast.success('Contact updated.');
      } else {
        await addItem('contacts', 'ct', { ...payload, isDemo: false });
        toast.success('Contact created.');
      }
      setModalOpen(false);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save contact.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await removeItem('contacts', deleteTarget.id);
      if (detail?.id === deleteTarget.id) setDetail(null);
      setDeleteTarget(null);
      toast.success('Contact deleted.');
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete contact.');
    } finally {
      setSaving(false);
    }
  };

  const handleImport = async (file: File) => {
    const rows = parseCsvText(await file.text());
    let added = 0;
    for (const r of rows.slice(0, 25)) {
      const fullName = r.fullName || r['Full Name'] || r.name || '';
      if (!fullName) continue;
      await addItem('contacts', 'ct', {
        fullName: truncate(fullName, 140),
        email: truncate(r.email || r.Email || '', 200),
        phone: truncate(r.phone || r.Phone || '', 40),
        companyId: '',
        companyName: truncate(r.company || r.companyName || r.Company || '', 120),
        designation: truncate(r.designation || r.Title || '', 100),
        tags: [],
        assignedTo: account?.uid || '',
        assignedName: account?.displayName || '',
        status: 'Active',
        notes: truncate(r.notes || '', 2000),
        isDemo: false,
      });
      added += 1;
    }
    toast.success(`Imported ${added} contact(s).`);
    await refreshAll();
  };

  const relatedDeals = detail ? deals.filter((d) => d.contactId === detail.id) : [];
  const relatedActs = detail ? activities.filter((a) => a.relatedId === detail.id) : [];

  return (
    <div>
      <PageHeader
        title="Contacts"
        description="Manage customer relationships, titles, company links, and follow-up schedules."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImport(f);
                e.target.value = '';
              }}
            />
            {canWrite && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#131A2E] whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Import CSV
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'zeora-contacts',
                  filtered.map((c) => ({
                    fullName: c.fullName,
                    email: c.email || '',
                    phone: c.phone || '',
                    company: c.companyName || '',
                    designation: c.designation || '',
                    status: c.status,
                    tags: (c.tags || []).join('; '),
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#131A2E] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Contact
              </button>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, company, tag..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]"
        >
          <option value="All">All statuses</option>
          {STATUS_LIST.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No contacts found"
          description="Add customer contacts or convert qualified leads to populate your directory."
          actionLabel={canWrite ? 'Add Contact' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Company & Role</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Tags</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Follow-up</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46] text-sm">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <button type="button" onClick={() => setDetail(c)} className="text-left group">
                        <div className="font-medium text-[#172033] dark:text-white group-hover:text-[#635BFF] dark:group-hover:text-indigo-400">
                          {c.fullName}
                          <DemoMarker isDemo={c.isDemo} />
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{c.email || '—'}</div>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      <div>{c.companyName || '—'}</div>
                      <div className="text-xs text-slate-400">{c.designation || ''}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {c.phone || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {(c.tags || []).length > 0 ? (c.tags || []).join(' · ') : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText label={c.status} />
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {c.followUpDate || '—'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canWrite && (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Edit contact"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-[#E65353] hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            title="Delete contact"
                          >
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Contact' : 'Create Contact'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Full Name *</label>
              <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Designation</label>
              <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Associated Company</label>
              <select
                value={form.companyId}
                onChange={(e) => {
                  const found = companies.find((co) => co.id === e.target.value);
                  setForm({ ...form, companyId: e.target.value, companyName: found?.name || form.companyName });
                }}
                className={inputCls}
              >
                <option value="">Select company...</option>
                {companies.map((co) => (
                  <option key={co.id} value={co.id}>{co.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Or Company Name</label>
              <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ContactStatus })} className={inputCls}>
                {STATUS_LIST.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Follow-up Date</label>
              <input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Website</label>
              <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">LinkedIn</label>
              <input value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Tags (comma separated)</label>
            <input value={form.tagsText} onChange={(e) => setForm({ ...form, tagsText: e.target.value })} placeholder="Decision Maker, Enterprise" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Notes</label>
            <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Contact'}
            </button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.fullName || ''}
        subtitle={detail ? `${detail.designation || 'Contact'} · ${detail.companyName || 'Independent'}` : ''}
      >
        {detail && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 text-sm pb-5 border-b border-[#E8EAF0] dark:border-[#232C46]">
              <div><div className="text-xs text-slate-400">Status</div><StatusText label={detail.status} /></div>
              <div><div className="text-xs text-slate-400">Email</div><div className="truncate">{detail.email || '—'}</div></div>
              <div><div className="text-xs text-slate-400">Phone</div><div className="font-mono text-xs">{detail.phone || '—'}</div></div>
              <div><div className="text-xs text-slate-400">Follow-up</div><div className="font-mono text-xs">{detail.followUpDate || '—'}</div></div>
              <div><div className="text-xs text-slate-400">LinkedIn</div><div className="text-xs truncate">{detail.linkedin || '—'}</div></div>
              <div><div className="text-xs text-slate-400">Tags</div><div className="text-xs">{(detail.tags || []).join(' · ') || '—'}</div></div>
            </div>

            {detail.notes && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-1">Notes</h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{detail.notes}</p>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Associated Deals ({relatedDeals.length})</h4>
              <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                {relatedDeals.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No linked deals yet.</p>
                ) : (
                  relatedDeals.map((d) => (
                    <div key={d.id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#172033] dark:text-white">{d.title}</span>
                      <span className="font-mono tabular-nums">{formatCurrency(d.value, currency)} · {d.stage}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Communication History ({relatedActs.length})</h4>
              <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                {relatedActs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No recorded interactions yet.</p>
                ) : (
                  relatedActs.map((a) => (
                    <div key={a.id} className="py-2.5 text-xs">
                      <div className="font-medium text-[#172033] dark:text-white">{a.subject}</div>
                      <div className="text-slate-400 mt-0.5">{a.type} · {formatDate(a.occurredAt || a.createdAt)}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete contact?"
        message={`Remove ${deleteTarget?.fullName || 'this contact'} permanently from your workspace?`}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
