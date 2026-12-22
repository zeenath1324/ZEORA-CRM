import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRightCircle,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Drawer, Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import {
  calculateLeadScore,
  canWriteCRM,
  exportToCsv,
  formatCurrency,
  formatDate,
  parseCsvText,
  truncate,
} from '../lib/utils';
import {
  LEAD_SOURCES,
  type Lead,
  type LeadStatus,
  type PriorityLevel,
} from '../types/crm';

const STATUS_OPTIONS: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Unqualified', 'Converted'];
const PRIORITY_OPTIONS: PriorityLevel[] = ['Low', 'Medium', 'High', 'Urgent'];

const emptyForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  company: '',
  jobTitle: '',
  source: 'Website',
  campaignId: '',
  status: 'New' as LeadStatus,
  priority: 'Medium' as PriorityLevel,
  assignedTo: '',
  assignedName: '',
  estimatedValue: 0,
  followUpDate: '',
  notes: '',
};

export function LeadsPage() {
  const { account } = useAuth();
  const {
    leads,
    contacts,
    companies,
    campaigns,
    activities,
    members,
    currency,
    loading,
    addItem,
    patchItem,
    removeItem,
    refreshAll,
    runAutomations,
  } = useCrmData();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const canWrite = canWriteCRM(account?.role);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'name' | 'value' | 'score'>('value');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOwnerId, setBulkOwnerId] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Lead | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [detailLead, setDetailLead] = useState<Lead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [converting, setConverting] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads
      .filter((l) => (statusFilter === 'All' ? true : l.status === statusFilter))
      .filter((l) => (sourceFilter === 'All' ? true : l.source === sourceFilter))
      .filter((l) => {
        if (!q) return true;
        return [l.firstName, l.lastName, l.email, l.company, l.leadCode, l.assignedName]
          .some((v) => (v || '').toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (sortBy === 'name') return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
        if (sortBy === 'score') return Number(b.score || 0) - Number(a.score || 0);
        return Number(b.estimatedValue || 0) - Number(a.estimatedValue || 0);
      });
  }, [leads, search, statusFilter, sourceFilter, sortBy]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      assignedTo: account?.uid || '',
      assignedName: account?.displayName || '',
    });
    setModalOpen(true);
  };

  const openEdit = (lead: Lead) => {
    setEditing(lead);
    setForm({
      firstName: lead.firstName,
      lastName: lead.lastName || '',
      email: lead.email || '',
      phone: lead.phone || '',
      company: lead.company || '',
      jobTitle: lead.jobTitle || '',
      source: lead.source || 'Website',
      campaignId: lead.campaignId || '',
      status: lead.status,
      priority: lead.priority,
      assignedTo: lead.assignedTo || account?.uid || '',
      assignedName: lead.assignedName || account?.displayName || '',
      estimatedValue: Number(lead.estimatedValue || 0),
      followUpDate: lead.followUpDate || '',
      notes: lead.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim()) {
      toast.error('First name is required.');
      return;
    }
    setSaving(true);
    try {
      const assignedMember = members.find((m) => m.uid === form.assignedTo);
      const assignedName = assignedMember?.displayName || form.assignedName || account?.displayName || '';
      const score = calculateLeadScore({
        email: form.email,
        phone: form.phone,
        company: form.company,
        jobTitle: form.jobTitle,
        estimatedValue: Number(form.estimatedValue || 0),
        status: form.status,
        priority: form.priority,
      });

      const payload = {
        leadCode: editing?.leadCode || `LD-${Math.floor(1000 + Math.random() * 9000)}`,
        firstName: truncate(form.firstName.trim(), 80),
        lastName: truncate(form.lastName.trim(), 80),
        email: truncate(form.email.trim(), 200),
        phone: truncate(form.phone.trim(), 40),
        company: truncate(form.company.trim(), 120),
        jobTitle: truncate(form.jobTitle.trim(), 100),
        source: truncate(form.source, 60),
        campaignId: truncate(form.campaignId, 128),
        status: form.status,
        priority: form.priority,
        score,
        assignedTo: truncate(form.assignedTo || account?.uid || '', 128),
        assignedName: truncate(assignedName, 100),
        estimatedValue: Math.max(0, Number(form.estimatedValue || 0)),
        followUpDate: truncate(form.followUpDate, 40),
        notes: truncate(form.notes, 2000),
      };

      if (editing) {
        await patchItem('leads', editing.id, payload);
        if (editing.status !== 'Qualified' && form.status === 'Qualified') {
          await runAutomations('lead.qualified', `${form.firstName} ${form.lastName}`.trim(), editing.id);
        }
        toast.success('Lead updated.');
      } else {
        const newId = await addItem('leads', 'lead', {
          ...payload,
          lastContactedAt: new Date().toISOString(),
          isDemo: false,
        });
        await runAutomations('lead.created', `${form.firstName} ${form.lastName}`.trim(), newId);
        if (form.status === 'Qualified') {
          await runAutomations('lead.qualified', `${form.firstName} ${form.lastName}`.trim(), newId);
        }
        toast.success('Lead created.');
      }
      setModalOpen(false);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await removeItem('leads', deleteTarget.id);
      if (detailLead?.id === deleteTarget.id) setDetailLead(null);
      setDeleteTarget(null);
      toast.success('Lead deleted.');
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleBulkAssign = async () => {
    if (!selectedIds.length || !bulkOwnerId) return;
    const owner = members.find((m) => m.uid === bulkOwnerId);
    if (!owner) return;
    setSaving(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          patchItem('leads', id, { assignedTo: owner.uid, assignedName: owner.displayName })
        )
      );
      setSelectedIds([]);
      setBulkOwnerId('');
      toast.success(`Assigned ${selectedIds.length} lead(s) to ${owner.displayName}.`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk assignment failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleConvertLead = async (lead: Lead) => {
    if (!canWrite) return;
    if (lead.status === 'Converted') {
      toast.info('This lead has already been converted.');
      return;
    }
    setConverting(true);
    try {
      const fullName = `${lead.firstName} ${lead.lastName || ''}`.trim();
      const companyName = (lead.company || '').trim();

      // Prevent duplicate Company
      let companyId = '';
      if (companyName) {
        const existingCompany = companies.find(
          (c) => c.name.toLowerCase() === companyName.toLowerCase()
        );
        if (existingCompany) {
          companyId = existingCompany.id;
        } else {
          companyId = await addItem('companies', 'co', {
            name: truncate(companyName, 140),
            industry: '',
            employeeSize: '',
            website: '',
            annualRevenue: 0,
            phone: truncate(lead.phone || '', 40),
            address: '',
            ownerId: lead.assignedTo || account?.uid || '',
            ownerName: lead.assignedName || account?.displayName || '',
            notes: `Converted from lead ${lead.leadCode || fullName}.`,
            isDemo: false,
          });
        }
      }

      // Prevent duplicate Contact by email
      let contactId = '';
      const existingContact = lead.email
        ? contacts.find((c) => (c.email || '').toLowerCase() === lead.email!.toLowerCase())
        : undefined;
      if (existingContact) {
        contactId = existingContact.id;
      } else {
        contactId = await addItem('contacts', 'ct', {
          fullName: truncate(fullName, 140),
          email: truncate(lead.email || '', 200),
          phone: truncate(lead.phone || '', 40),
          companyId,
          companyName: truncate(companyName, 120),
          designation: truncate(lead.jobTitle || '', 100),
          address: '',
          website: '',
          linkedin: '',
          tags: ['Converted Lead'],
          assignedTo: lead.assignedTo || account?.uid || '',
          assignedName: lead.assignedName || account?.displayName || '',
          status: 'Active',
          followUpDate: lead.followUpDate || '',
          notes: truncate(lead.notes || '', 2000),
          isDemo: false,
        });
      }

      // Create Deal
      await addItem('deals', 'deal', {
        title: truncate(`${companyName || fullName} — Opportunity`, 160),
        value: Math.max(0, Number(lead.estimatedValue || 0)),
        stage: 'Qualification',
        probability: 20,
        priority: lead.priority,
        status: 'Open',
        expectedCloseDate: '',
        contactId,
        contactName: truncate(fullName, 140),
        companyId,
        companyName: truncate(companyName, 140),
        ownerId: lead.assignedTo || account?.uid || '',
        ownerName: lead.assignedName || account?.displayName || '',
        source: truncate(lead.source || '', 60),
        notes: truncate(lead.notes || '', 2000),
        isDemo: false,
      });

      await patchItem('leads', lead.id, { status: 'Converted' });
      await addItem('activities', 'act', {
        type: 'Note',
        subject: `Converted lead ${fullName} into Contact, Company & Deal`,
        details: companyName ? `Associated company: ${companyName}` : 'No company specified.',
        relatedType: 'Lead',
        relatedId: lead.id,
        relatedName: truncate(fullName, 140),
        outcome: 'Converted',
        occurredAt: new Date().toISOString(),
        performedBy: account?.uid || '',
        performedByName: account?.displayName || '',
        isDemo: false,
      });

      toast.success(`Converted ${fullName} without duplicates.`);
      setDetailLead(null);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setConverting(false);
    }
  };

  const handleAddLeadNote = async () => {
    if (!detailLead || !noteInput.trim()) return;
    const fullName = `${detailLead.firstName} ${detailLead.lastName || ''}`.trim();
    try {
      await addItem('activities', 'act', {
        type: 'Note',
        subject: `Note on ${fullName}`,
        details: truncate(noteInput.trim(), 2500),
        relatedType: 'Lead',
        relatedId: detailLead.id,
        relatedName: truncate(fullName, 140),
        outcome: 'Logged',
        occurredAt: new Date().toISOString(),
        performedBy: account?.uid || '',
        performedByName: account?.displayName || '',
        isDemo: false,
      });
      setNoteInput('');
      toast.success('Interaction note logged.');
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not log note.');
    }
  };

  const handleCsvImport = async (file: File) => {
    const text = await file.text();
    const rows = parseCsvText(text);
    if (!rows.length) {
      toast.error('CSV file appears empty or missing headers.');
      return;
    }
    let created = 0;
    for (const r of rows.slice(0, 25)) {
      const firstName = r.firstName || r['First Name'] || r.name || '';
      if (!firstName) continue;
      const estimatedValue = Number(r.estimatedValue || r['Estimated Value'] || 0) || 0;
      const statusRaw = r.status || r.Status || 'New';
      const status: LeadStatus = STATUS_OPTIONS.includes(statusRaw as LeadStatus)
        ? (statusRaw as LeadStatus)
        : 'New';
      await addItem('leads', 'lead', {
        leadCode: `LD-${Math.floor(1000 + Math.random() * 9000)}`,
        firstName: truncate(firstName, 80),
        lastName: truncate(r.lastName || r['Last Name'] || '', 80),
        email: truncate(r.email || r.Email || '', 200),
        phone: truncate(r.phone || r.Phone || '', 40),
        company: truncate(r.company || r.Company || '', 120),
        jobTitle: truncate(r.jobTitle || r['Job Title'] || '', 100),
        source: truncate(r.source || r.Source || 'Website', 60),
        campaignId: '',
        status,
        priority: 'Medium',
        score: calculateLeadScore({ email: r.email, company: r.company, estimatedValue, status }),
        assignedTo: account?.uid || '',
        assignedName: account?.displayName || '',
        estimatedValue,
        notes: truncate(r.notes || r.Notes || '', 2000),
        isDemo: false,
      });
      created += 1;
    }
    toast.success(`Imported ${created} lead(s) from CSV.`);
    await refreshAll();
  };

  const leadActivities = detailLead
    ? activities.filter((a) => a.relatedId === detailLead.id)
    : [];

  return (
    <div>
      <PageHeader
        title="Leads"
        description="Capture, score, qualify, and convert prospective customers into accounts and deals."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleCsvImport(f);
                e.target.value = '';
              }}
            />
            {canWrite && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#131A2E] text-[#172033] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Import CSV
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'zeora-leads',
                  filtered.map((l) => ({
                    leadCode: l.leadCode || '',
                    firstName: l.firstName,
                    lastName: l.lastName || '',
                    email: l.email || '',
                    phone: l.phone || '',
                    company: l.company || '',
                    source: l.source || '',
                    status: l.status,
                    priority: l.priority,
                    score: l.score || 0,
                    estimatedValue: l.estimatedValue,
                    owner: l.assignedName || '',
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#131A2E] text-[#172033] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-80 whitespace-nowrap"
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
                Add Lead
              </button>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, company, email..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-slate-200"
          >
            <option value="All">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-slate-200"
          >
            <option value="All">All sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'value' | 'score')}
            className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-slate-200"
          >
            <option value="value">Sort: Est. Value</option>
            <option value="score">Sort: Lead Score</option>
            <option value="name">Sort: Name</option>
          </select>
        </div>

        {canWrite && selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
              {selectedIds.length} selected
            </span>
            <select
              value={bulkOwnerId}
              onChange={(e) => setBulkOwnerId(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]"
            >
              <option value="">Assign owner...</option>
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>{m.displayName}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!bulkOwnerId || saving}
              onClick={handleBulkAssign}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#635BFF] text-white disabled:opacity-50"
            >
              Apply
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No leads match your view"
          description="Add your first lead manually or import a CSV spreadsheet with First Name, Email, Company, Source, and Estimated Value columns."
          actionLabel={canWrite ? 'Add First Lead' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {canWrite && (
                    <th className="py-3 pl-4 w-10">
                      <input
                        type="checkbox"
                        checked={selectedIds.length === filtered.length && filtered.length > 0}
                        onChange={(e) =>
                          setSelectedIds(e.target.checked ? filtered.map((l) => l.id) : [])
                        }
                        aria-label="Select all leads"
                      />
                    </th>
                  )}
                  <th className="py-3 px-4">Lead</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-4 text-right">Est. Value</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46] text-sm">
                {filtered.map((lead) => (
                  <tr
                    key={lead.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {canWrite && (
                      <td className="py-3 pl-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(lead.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, lead.id] : prev.filter((i) => i !== lead.id)
                            )
                          }
                          aria-label={`Select ${lead.firstName}`}
                        />
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setDetailLead(lead)}
                        className="text-left group"
                      >
                        <div className="font-medium text-[#172033] dark:text-white group-hover:text-[#635BFF] dark:group-hover:text-indigo-400">
                          {lead.firstName} {lead.lastName}
                          <DemoMarker isDemo={lead.isDemo} />
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {lead.leadCode ? `${lead.leadCode} · ` : ''}
                          {lead.email || 'No email'}
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      <div>{lead.company || '—'}</div>
                      {lead.jobTitle && (
                        <div className="text-xs text-slate-400">{lead.jobTitle}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {lead.source || 'Direct'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText label={lead.status} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusText label={lead.priority} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-[#172033] dark:text-slate-200 tabular-nums">
                      {lead.score ?? calculateLeadScore(lead)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-medium text-[#172033] dark:text-white tabular-nums">
                      {formatCurrency(lead.estimatedValue, currency)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {lead.assignedName || 'Unassigned'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canWrite && lead.status !== 'Converted' && (
                          <button
                            type="button"
                            onClick={() => void handleConvertLead(lead)}
                            title="Convert lead"
                            className="p-1.5 rounded-md text-[#16A36A] hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                          >
                            <ArrowRightCircle className="w-4 h-4" />
                          </button>
                        )}
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(lead)}
                              title="Edit lead"
                              className="p-1.5 rounded-md text-slate-500 hover:text-[#172033] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(lead)}
                              title="Delete lead"
                              className="p-1.5 rounded-md text-slate-500 hover:text-[#E65353] hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Lead' : 'Create Lead'}
        description="Lead score updates automatically based on profile completeness, role seniority, value, and stage."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="First Name *">
              <input
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Last Name">
              <input
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Phone">
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Company">
              <input
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Job Title">
              <input
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Source">
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className={inputCls}
              >
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Campaign (Optional)">
              <select
                value={form.campaignId}
                onChange={(e) => setForm({ ...form, campaignId: e.target.value })}
                className={inputCls}
              >
                <option value="">None</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as LeadStatus })}
                className={inputCls}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })}
                className={inputCls}
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label={`Estimated Value (${currency})`}>
              <input
                type="number"
                min={0}
                value={form.estimatedValue}
                onChange={(e) => setForm({ ...form, estimatedValue: Number(e.target.value) })}
                className={inputCls}
              />
            </Field>
            <Field label="Follow-up Date">
              <input
                type="date"
                value={form.followUpDate}
                onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="Assigned Owner">
            <select
              value={form.assignedTo}
              onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
              className={inputCls}
            >
              {members.length === 0 && (
                <option value={account?.uid || ''}>{account?.displayName || 'Me'}</option>
              )}
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>{m.displayName}</option>
              ))}
            </select>
          </Field>
          <Field label="Notes">
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputCls}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Lead'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detailLead)}
        onClose={() => setDetailLead(null)}
        title={detailLead ? `${detailLead.firstName} ${detailLead.lastName || ''}`.trim() : ''}
        subtitle={
          detailLead
            ? `${detailLead.company || 'No company'} · ${detailLead.jobTitle || 'Lead'} · Score ${detailLead.score ?? 0}/100`
            : ''
        }
      >
        {detailLead && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 text-sm pb-5 border-b border-[#E8EAF0] dark:border-[#232C46]">
              <div>
                <div className="text-xs text-slate-400">Status</div>
                <div className="mt-0.5"><StatusText label={detailLead.status} /></div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Priority</div>
                <div className="mt-0.5"><StatusText label={detailLead.priority} /></div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Estimated Value</div>
                <div className="font-mono font-semibold text-[#172033] dark:text-white mt-0.5 tabular-nums">
                  {formatCurrency(detailLead.estimatedValue, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Follow-up Date</div>
                <div className="font-mono text-xs mt-1">{detailLead.followUpDate || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Email</div>
                <div className="mt-0.5 truncate">{detailLead.email || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Phone</div>
                <div className="font-mono text-xs mt-1">{detailLead.phone || '—'}</div>
              </div>
            </div>

            {canWrite && detailLead.status !== 'Converted' && (
              <button
                type="button"
                disabled={converting}
                onClick={() => void handleConvertLead(detailLead)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#16A36A] hover:bg-[#138c5b] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <ArrowRightCircle className="w-4 h-4" />
                {converting ? 'Converting...' : 'Convert to Contact, Company & Deal'}
              </button>
            )}

            {detailLead.notes && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Notes</h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {detailLead.notes}
                </p>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Interaction History
              </h4>
              {canWrite && (
                <div className="flex gap-2 mb-4">
                  <input
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add a call recap or follow-up note..."
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={handleAddLeadNote}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] text-white shrink-0"
                  >
                    Log
                  </button>
                </div>
              )}
              <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                {leadActivities.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">No interactions logged for this lead yet.</p>
                ) : (
                  leadActivities.map((a) => (
                    <div key={a.id} className="py-3">
                      <div className="text-xs font-semibold text-[#172033] dark:text-white">{a.subject}</div>
                      {a.details && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{a.details}</div>
                      )}
                      <div className="text-[11px] text-slate-400 mt-1">
                        {a.type} · {a.performedByName} · {formatDate(a.occurredAt || a.createdAt)}
                      </div>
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
        title="Delete lead?"
        message={`This will permanently delete ${deleteTarget?.firstName || ''} ${deleteTarget?.lastName || ''} from your organization's leads.`}
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}
