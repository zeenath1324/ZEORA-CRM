import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Drawer, Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, formatCompactCurrency, formatCurrency, truncate } from '../lib/utils';
import type { Company } from '../types/crm';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

const emptyForm = {
  name: '',
  industry: '',
  employeeSize: '50-100',
  website: '',
  annualRevenue: 0,
  phone: '',
  address: '',
  notes: '',
};

export function CompaniesPage() {
  const { account } = useAuth();
  const { companies, contacts, deals, activities, currency, loading, addItem, patchItem, removeItem, refreshAll } = useCrmData();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [detail, setDetail] = useState<Company | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies
      .filter((c) => !q || [c.name, c.industry, c.address].some((v) => (v || '').toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [companies, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c: Company) => {
    setEditing(c);
    setForm({
      name: c.name,
      industry: c.industry || '',
      employeeSize: c.employeeSize || '',
      website: c.website || '',
      annualRevenue: Number(c.annualRevenue || 0),
      phone: c.phone || '',
      address: c.address || '',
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
        industry: truncate(form.industry.trim(), 80),
        employeeSize: truncate(form.employeeSize.trim(), 40),
        website: truncate(form.website.trim(), 200),
        annualRevenue: Math.max(0, Number(form.annualRevenue || 0)),
        phone: truncate(form.phone.trim(), 40),
        address: truncate(form.address.trim(), 240),
        ownerId: editing?.ownerId || account?.uid || '',
        ownerName: editing?.ownerName || account?.displayName || '',
        notes: truncate(form.notes, 2000),
      };
      if (editing) {
        await patchItem('companies', editing.id, payload);
        toast.success('Company updated.');
      } else {
        await addItem('companies', 'co', { ...payload, isDemo: false });
        toast.success('Company created.');
      }
      setModalOpen(false);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save company.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await removeItem('companies', deleteTarget.id);
      if (detail?.id === deleteTarget.id) setDetail(null);
      setDeleteTarget(null);
      toast.success('Company deleted.');
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete company.');
    } finally {
      setSaving(false);
    }
  };

  const coContacts = detail ? contacts.filter((c) => c.companyId === detail.id || c.companyName === detail.name) : [];
  const coDeals = detail ? deals.filter((d) => d.companyId === detail.id || d.companyName === detail.name) : [];
  const coActs = detail ? activities.filter((a) => a.relatedId === detail.id) : [];

  return (
    <div>
      <PageHeader
        title="Companies"
        description="Track client accounts, industry classification, linked contacts, and account revenue."
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Company
            </button>
          ) : undefined
        }
      />

      <div className="mb-4 relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company or industry..."
          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30"
        />
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No companies registered"
          description="Register client organizations to associate contacts, opportunities, and account notes."
          actionLabel={canWrite ? 'Register Company' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Industry</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4 text-right">Annual Revenue</th>
                  <th className="py-3 px-4 text-right">Contacts</th>
                  <th className="py-3 px-4 text-right">Open Deals</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46] text-sm">
                {filtered.map((co) => {
                  const ctCount = contacts.filter((c) => c.companyId === co.id || c.companyName === co.name).length;
                  const dealCount = deals.filter((d) => (d.companyId === co.id || d.companyName === co.name) && d.status === 'Open').length;
                  return (
                    <tr key={co.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <button type="button" onClick={() => setDetail(co)} className="text-left group">
                          <div className="font-medium text-[#172033] dark:text-white group-hover:text-[#635BFF] dark:group-hover:text-indigo-400">
                            {co.name}
                            <DemoMarker isDemo={co.isDemo} />
                          </div>
                          <div className="text-xs text-slate-400 truncate max-w-[220px]">{co.website || co.address || '—'}</div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{co.industry || '—'}</td>
                      <td className="py-3 px-4 text-xs text-slate-500 font-mono">{co.employeeSize || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {formatCompactCurrency(co.annualRevenue, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{ctCount}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{dealCount}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canWrite && (
                          <div className="inline-flex gap-1">
                            <button type="button" onClick={() => openEdit(co)} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => setDeleteTarget(co)} className="p-1.5 rounded-md text-slate-500 hover:text-[#E65353] hover:bg-rose-50 dark:hover:bg-rose-950/30">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Company' : 'Register Company'} maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Company Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Industry</label>
              <input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Employee Size</label>
              <input value={form.employeeSize} onChange={(e) => setForm({ ...form, employeeSize: e.target.value })} placeholder="50-200" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Annual Revenue ({currency})</label>
              <input type="number" min={0} value={form.annualRevenue} onChange={(e) => setForm({ ...form, annualRevenue: Number(e.target.value) })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Website</label>
              <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Address</label>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Notes</label>
              <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Company'}
            </button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name || ''}
        subtitle={detail ? `${detail.industry || 'Account'} · ${detail.employeeSize || '—'} employees` : ''}
      >
        {detail && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 text-sm pb-5 border-b border-[#E8EAF0] dark:border-[#232C46]">
              <div><div className="text-xs text-slate-400">Annual Revenue</div><div className="font-mono font-semibold">{formatCurrency(detail.annualRevenue, currency)}</div></div>
              <div><div className="text-xs text-slate-400">Owner</div><div>{detail.ownerName || '—'}</div></div>
              <div><div className="text-xs text-slate-400">Phone</div><div className="font-mono text-xs">{detail.phone || '—'}</div></div>
              <div><div className="text-xs text-slate-400">Website</div><div className="text-xs truncate">{detail.website || '—'}</div></div>
              <div className="col-span-2"><div className="text-xs text-slate-400">Address</div><div className="text-xs">{detail.address || '—'}</div></div>
            </div>
            {detail.notes && <p className="text-sm text-slate-600 dark:text-slate-300">{detail.notes}</p>}
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Contacts ({coContacts.length})</h4>
              <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                {coContacts.length === 0 ? <p className="text-xs text-slate-400 py-2">No linked contacts.</p> : coContacts.map((c) => (
                  <div key={c.id} className="py-2.5 flex justify-between text-xs">
                    <span className="font-medium text-[#172033] dark:text-white">{c.fullName}</span>
                    <span className="text-slate-400">{c.designation || c.email}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Deals ({coDeals.length})</h4>
              <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                {coDeals.length === 0 ? <p className="text-xs text-slate-400 py-2">No linked deals.</p> : coDeals.map((d) => (
                  <div key={d.id} className="py-2.5 flex justify-between items-center text-xs">
                    <span className="font-medium text-[#172033] dark:text-white">{d.title}</span>
                    <span className="flex items-center gap-3 font-mono tabular-nums">{formatCurrency(d.value, currency)} <StatusText label={d.stage} /></span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Timeline ({coActs.length})</h4>
              <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                {coActs.length === 0 ? <p className="text-xs text-slate-400 py-2">No recorded account activities.</p> : coActs.map((a) => (
                  <div key={a.id} className="py-2 text-xs">
                    <div className="font-medium">{a.subject}</div>
                    <div className="text-slate-400">{a.type} · {a.performedByName}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete company?"
        message={`Delete ${deleteTarget?.name || 'this company'} permanently? Linked contacts and deals will remain intact.`}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
