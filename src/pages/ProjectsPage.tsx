import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FolderKanban,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { DemoMarker, StatusText } from '../components/ui/Badge';
import { ConfirmDialog, Drawer, Modal } from '../components/ui/Modal';
import { EmptyState, PageHeader, StatCard, TableSkeleton } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import {
  canWriteCRM,
  cn,
  exportToCsv,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  isOverdueDate,
} from '../lib/utils';
import type { PriorityLevel, Project, ProjectStatus } from '../types/crm';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

const STATUS_TABS: ('All' | ProjectStatus)[] = [
  'All',
  'Planning',
  'Active',
  'On Hold',
  'Completed',
  'Cancelled',
];

const PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Urgent'];

interface ProjectFormState {
  name: string;
  projectCode: string;
  description: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  progress: number;
  budget: string;
  spent: string;
  startDate: string;
  dueDate: string;
  companyId: string;
  dealId: string;
  ownerId: string;
}

function nextProjectCode(projects: Project[]): string {
  const nums = projects
    .map((p) => {
      const m = (p.projectCode || '').match(/(\d+)$/);
      return m ? Number(m[1]) : 0;
    })
    .filter((n) => Number.isFinite(n));
  const max = nums.length ? Math.max(...nums) : 200;
  return `PRJ-${max + 1}`;
}

export function ProjectsPage() {
  const { account } = useAuth();
  const {
    projects,
    companies,
    deals,
    members,
    currency,
    loading,
    liveState,
    addItem,
    patchItem,
    removeItem,
    runAutomations,
  } = useCrmData();
  const toast = useToast();
  const writable = canWriteCRM(account?.role);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Local draft progress map so slider drags never write per tick
  const [draftProgress, setDraftProgress] = useState<Record<string, number>>({});

  const [form, setForm] = useState<ProjectFormState>({
    name: '',
    projectCode: '',
    description: '',
    status: 'Planning',
    priority: 'Medium',
    progress: 0,
    budget: '',
    spent: '0',
    startDate: '',
    dueDate: '',
    companyId: '',
    dealId: '',
    ownerId: '',
  });

  // Always keep drawer view synced with live Firestore snapshot
  const activeDrawerProject = useMemo(
    () => (selected ? projects.find((p) => p.id === selected.id) || null : null),
    [selected, projects]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...projects]
      .filter((p) => {
        if (statusFilter !== 'All' && p.status !== statusFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.projectCode || '').toLowerCase().includes(q) ||
          (p.companyName || '').toLowerCase().includes(q) ||
          (p.dealTitle || '').toLowerCase().includes(q) ||
          (p.ownerName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  }, [projects, search, statusFilter]);

  const stats = useMemo(() => {
    const total = projects.length;
    const active = projects.filter((p) => p.status === 'Active' || p.status === 'Planning').length;
    const completed = projects.filter((p) => p.status === 'Completed').length;
    const avgProgress = total
      ? Math.round(projects.reduce((sum, p) => sum + Number(p.progress || 0), 0) / total)
      : 0;
    const totalBudget = projects.reduce((sum, p) => sum + Number(p.budget || 0), 0);
    const totalSpent = projects.reduce((sum, p) => sum + Number(p.spent || 0), 0);
    return { total, active, completed, avgProgress, totalBudget, totalSpent };
  }, [projects]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      projectCode: nextProjectCode(projects),
      description: '',
      status: 'Planning',
      priority: 'Medium',
      progress: 0,
      budget: '',
      spent: '0',
      startDate: new Date().toISOString().slice(0, 10),
      dueDate: '',
      companyId: '',
      dealId: '',
      ownerId: account?.uid || '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setForm({
      name: p.name,
      projectCode: p.projectCode || '',
      description: p.description || '',
      status: p.status,
      priority: p.priority,
      progress: p.progress,
      budget: p.budget !== undefined ? String(p.budget) : '',
      spent: p.spent !== undefined ? String(p.spent) : '0',
      startDate: p.startDate || '',
      dueDate: p.dueDate || '',
      companyId: p.companyId || '',
      dealId: p.dealId || '',
      ownerId: p.ownerId || '',
    });
    setModalOpen(true);
  };

  const handlePrefillDeal = (dealId: string) => {
    const d = deals.find((item) => item.id === dealId);
    if (!d) {
      setForm((f) => ({ ...f, dealId: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      dealId: d.id,
      companyId: d.companyId || f.companyId,
      name: f.name || `${d.title} Delivery`,
      budget: f.budget || String(Math.round(Number(d.value || 0))),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!writable || !form.name.trim()) return;

    const progressVal = Math.max(0, Math.min(100, Math.round(Number(form.progress) || 0)));
    const budgetVal = Math.max(0, Math.min(1_000_000_000, Number(form.budget) || 0));
    const spentVal = Math.max(0, Math.min(1_000_000_000, Number(form.spent) || 0));

    const company = companies.find((c) => c.id === form.companyId);
    const deal = deals.find((d) => d.id === form.dealId);
    const owner = members.find((m) => m.uid === form.ownerId);

    const payload: Record<string, unknown> = {
      name: form.name.trim().slice(0, 180),
      projectCode: (form.projectCode.trim() || nextProjectCode(projects)).slice(0, 40),
      description: form.description.trim().slice(0, 2000),
      status: form.status,
      priority: form.priority,
      progress: progressVal,
      budget: budgetVal,
      spent: spentVal,
      startDate: form.startDate || '',
      dueDate: form.dueDate || '',
      companyId: company?.id || '',
      companyName: company?.name || '',
      dealId: deal?.id || '',
      dealTitle: deal?.title || '',
      ownerId: owner?.uid || account?.uid || '',
      ownerName: owner?.displayName || account?.displayName || '',
    };

    setSaving(true);
    try {
      if (editing) {
        await patchItem('projects', editing.id, payload);
        toast.success('Project updated live across workspace.');
      } else {
        const id = await addItem('projects', 'prj', { ...payload, isDemo: false });
        toast.success('Project created.');
        await runAutomations('project_created', String(payload.name), id);
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  const commitProgress = async (p: Project, rawValue: number) => {
    if (!writable) return;
    const value = Math.max(0, Math.min(100, Math.round(rawValue)));
    if (value === p.progress) {
      setDraftProgress((prev) => {
        const next = { ...prev };
        delete next[p.id];
        return next;
      });
      return;
    }
    try {
      const updates: Record<string, unknown> = { progress: value };
      if (value === 100 && p.status !== 'Completed') {
        updates.status = 'Completed';
      }
      await patchItem('projects', p.id, updates);
      toast.success(`Updated ${p.name} progress to ${value}%.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update progress.');
    } finally {
      setDraftProgress((prev) => {
        const next = { ...prev };
        delete next[p.id];
        return next;
      });
    }
  };

  const handleStatusChange = async (p: Project, nextStatus: ProjectStatus) => {
    if (!writable || p.status === nextStatus) return;
    try {
      const updates: Record<string, unknown> = { status: nextStatus };
      if (nextStatus === 'Completed' && p.progress < 100) {
        updates.progress = 100;
      }
      await patchItem('projects', p.id, updates);
      toast.success(`Status updated to ${nextStatus}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeItem('projects', deleteTarget.id);
      if (selected?.id === deleteTarget.id) setSelected(null);
      setDeleteTarget(null);
      toast.success('Project deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete project.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = () => {
    if (!filtered.length) return;
    exportToCsv(
      `zeora-projects-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered.map((p) => ({
        Code: p.projectCode || '',
        Name: p.name,
        Status: p.status,
        Priority: p.priority,
        Progress: `${p.progress}%`,
        Budget: p.budget ?? 0,
        Spent: p.spent ?? 0,
        Company: p.companyName || '',
        Deal: p.dealTitle || '',
        Owner: p.ownerName || '',
        StartDate: p.startDate || '',
        DueDate: p.dueDate || '',
      }))
    );
    toast.success(`Exported ${filtered.length} project(s) to CSV.`);
  };

  return (
    <div>
      <PageHeader
        title="Projects"
        description={
          liveState === 'live'
            ? 'Live Firestore delivery tracker synced instantaneously across tabs and teammates.'
            : 'Track active client deliveries, budgets, milestones, and completion progress.'
        }
        actions={
          <>
            <button
              type="button"
              onClick={handleExport}
              disabled={!filtered.length}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#131A2E] text-[#172033] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            {writable && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                New Project
              </button>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Projects"
          value={String(stats.total)}
          meta={`${stats.completed} completed`}
          icon={FolderKanban}
          accent="primary"
        />
        <StatCard
          label="Active Projects"
          value={String(stats.active)}
          meta="Planning & in execution"
          icon={CheckCircle2}
          accent="secondary"
        />
        <StatCard
          label="Avg Progress"
          value={`${stats.avgProgress}%`}
          meta="Across all tracked projects"
          icon={FolderKanban}
          accent="success"
        />
        <StatCard
          label="Budget vs Spent"
          value={formatCompactCurrency(stats.totalBudget, currency)}
          meta={`${formatCompactCurrency(stats.totalSpent, currency)} spent`}
          icon={Wallet}
          accent={stats.totalSpent > stats.totalBudget && stats.totalBudget > 0 ? 'danger' : 'warning'}
        />
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-4 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_TABS.map((tab) => {
            const count =
              tab === 'All'
                ? projects.length
                : projects.filter((p) => p.status === tab).length;
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums',
                  active
                    ? 'bg-[#635BFF] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                )}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects, companies, owners..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
            />
          </div>
          <div className="inline-flex items-center p-0.5 rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-slate-50 dark:bg-[#0F172A] shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card view"
              className={cn(
                'p-1.5 rounded-md transition-colors',
                viewMode === 'cards'
                  ? 'bg-white dark:bg-[#131A2E] text-[#635BFF] dark:text-indigo-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={cn(
                'p-1.5 rounded-md transition-colors',
                viewMode === 'table'
                  ? 'bg-white dark:bg-[#131A2E] text-[#635BFF] dark:text-indigo-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              )}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading && projects.length === 0 ? (
        <TableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Launch your first real-time client project or link one directly from a Won deal.'
              : 'Try adjusting your search query or status filter.'
          }
          actionLabel={projects.length === 0 && writable ? 'New Project' : undefined}
          onAction={projects.length === 0 && writable ? openCreate : undefined}
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const currentPct = draftProgress[p.id] ?? p.progress;
            const overdue = isOverdueDate(p.dueDate, p.status);
            const overBudget = (p.budget ?? 0) > 0 && (p.spent ?? 0) > (p.budget ?? 0);

            return (
              <div
                key={p.id}
                className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 dark:text-slate-500">
                      <span>{p.projectCode || 'PRJ'}</span>
                      <DemoMarker isDemo={p.isDemo} />
                    </div>
                    <h3 className="text-base font-semibold text-[#172033] dark:text-white mt-0.5 truncate">
                      {p.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                      <StatusText label={p.status} />
                      <span>·</span>
                      <StatusText label={p.priority} />
                      {p.companyName && (
                        <>
                          <span>·</span>
                          <span className="truncate max-w-[140px]">{p.companyName}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelected(p)}
                      aria-label="View project details"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#172033] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {writable && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label="Edit project"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#635BFF] dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          aria-label="Delete project"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#E65353] hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {p.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>
                )}

                {/* Progress Bar + Inline Release-to-Save Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400">Progress</span>
                    <span className="font-mono font-semibold text-[#172033] dark:text-white tabular-nums">
                      {currentPct}%
                    </span>
                  </div>
                  {writable ? (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={currentPct}
                      aria-label={`Progress for ${p.name}`}
                      onChange={(e) =>
                        setDraftProgress((prev) => ({
                          ...prev,
                          [p.id]: Number(e.target.value),
                        }))
                      }
                      onMouseUp={() => void commitProgress(p, draftProgress[p.id] ?? p.progress)}
                      onTouchEnd={() => void commitProgress(p, draftProgress[p.id] ?? p.progress)}
                      onKeyUp={(e) => {
                        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                          void commitProgress(p, draftProgress[p.id] ?? p.progress);
                        }
                      }}
                      className="w-full h-1.5 accent-[#635BFF] cursor-pointer"
                    />
                  ) : (
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#635BFF]"
                        style={{ width: `${Math.max(0, Math.min(100, p.progress))}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E8EAF0] dark:border-[#232C46] grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-slate-400 dark:text-slate-500">Budget / Spent</div>
                    <div className="font-mono font-medium text-[#172033] dark:text-white mt-0.5 tabular-nums">
                      {formatCompactCurrency(p.budget || 0, currency)}{' '}
                      <span className={cn('text-slate-400', overBudget && 'text-[#E65353]')}>
                        / {formatCompactCurrency(p.spent || 0, currency)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400 dark:text-slate-500">Due date</div>
                    <div
                      className={cn(
                        'font-mono font-medium mt-0.5 tabular-nums',
                        overdue
                          ? 'text-[#E65353] dark:text-rose-400'
                          : 'text-[#172033] dark:text-white'
                      )}
                    >
                      {p.dueDate ? formatDate(p.dueDate) : 'TBD'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/80 dark:bg-slate-900/50 border-b border-[#E8EAF0] dark:border-[#232C46] text-xs font-medium text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Company / Deal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3 text-right">Budget</th>
                  <th className="px-4 py-3 text-right">Spent</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                {filtered.map((p) => {
                  const overdue = isOverdueDate(p.dueDate, p.status);
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => setSelected(p)}
                          className="text-left group"
                        >
                          <div className="font-medium text-[#172033] dark:text-white group-hover:text-[#635BFF] dark:group-hover:text-indigo-400">
                            {p.name}
                            <DemoMarker isDemo={p.isDemo} />
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {p.projectCode || '—'}
                            {p.ownerName ? ` · ${p.ownerName}` : ''}
                          </div>
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        <div>{p.companyName || '—'}</div>
                        {p.dealTitle && (
                          <div className="text-slate-400 truncate max-w-[180px]">{p.dealTitle}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusText label={p.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusText label={p.priority} />
                      </td>
                      <td className="px-4 py-3.5 min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#635BFF]"
                              style={{ width: `${Math.max(0, Math.min(100, p.progress))}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs tabular-nums text-[#172033] dark:text-white w-9 text-right">
                            {p.progress}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#172033] dark:text-white">
                        {formatCurrency(p.budget || 0, currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {formatCurrency(p.spent || 0, currency)}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-3.5 font-mono text-xs tabular-nums whitespace-nowrap',
                          overdue
                            ? 'text-[#E65353] dark:text-rose-400 font-semibold'
                            : 'text-slate-500 dark:text-slate-400'
                        )}
                      >
                        {p.dueDate ? formatDate(p.dueDate) : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelected(p)}
                            aria-label="View project"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#172033] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {writable && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                aria-label="Edit project"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#635BFF] dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(p)}
                                aria-label="Delete project"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#E65353] hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Project' : 'New Project'}
        description="Project updates sync live via Firestore across every connected session."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && deals.length > 0 && (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46]">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Quick-create from existing Deal (optional)
              </label>
              <select
                value={form.dealId}
                onChange={(e) => handlePrefillDeal(e.target.value)}
                className={inputCls}
              >
                <option value="">— Start from scratch —</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.companyName || 'No company'} · {formatCurrency(d.value, currency)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Project Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Acme Corp CRM Onboarding"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Code</label>
              <input
                value={form.projectCode}
                onChange={(e) => setForm((f) => ({ ...f, projectCode: e.target.value }))}
                placeholder="PRJ-204"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Scope, key milestones, deliverables..."
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as ProjectStatus }))
                }
                className={inputCls}
              >
                {STATUS_TABS.filter((t) => t !== 'All').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priority: e.target.value as PriorityLevel }))
                }
                className={inputCls}
              >
                {PRIORITIES.map((pr) => (
                  <option key={pr} value={pr}>
                    {pr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Progress ({form.progress}%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.progress}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    progress: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                  }))
                }
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Budget ({currency})</label>
              <input
                type="number"
                min={0}
                step="any"
                value={form.budget}
                onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
                placeholder="0"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Spent ({currency})</label>
              <input
                type="number"
                min={0}
                step="any"
                value={form.spent}
                onChange={(e) => setForm((f) => ({ ...f, spent: e.target.value }))}
                placeholder="0"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Start Date</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Linked Company</label>
              <select
                value={form.companyId}
                onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}
                className={inputCls}
              >
                <option value="">None / Internal</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Project Owner</label>
              <select
                value={form.ownerId}
                onChange={(e) => setForm((f) => ({ ...f, ownerId: e.target.value }))}
                className={inputCls}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E8EAF0] dark:border-[#232C46]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={!!activeDrawerProject}
        onClose={() => setSelected(null)}
        title={activeDrawerProject?.name || 'Project Details'}
        subtitle={
          activeDrawerProject
            ? `${activeDrawerProject.projectCode || 'PRJ'} · ${activeDrawerProject.companyName || 'Internal'}`
            : undefined
        }
      >
        {activeDrawerProject && (() => {
          const p = activeDrawerProject;
          const draft = draftProgress[p.id] ?? p.progress;
          const budget = p.budget ?? 0;
          const spent = p.spent ?? 0;
          const variance = budget - spent;
          const overdue = isOverdueDate(p.dueDate, p.status);

          return (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-xs">
                  <StatusText label={p.status} />
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <StatusText label={p.priority} />
                  <DemoMarker isDemo={p.isDemo} />
                </div>
                {writable && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E8EAF0] dark:border-[#232C46] hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-200 dark:border-rose-900/50 text-[#E65353] hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                )}
              </div>

              {/* Status quick-switcher */}
              {writable && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                    Quick status update
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {STATUS_TABS.filter((s) => s !== 'All').map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void handleStatusChange(p, s as ProjectStatus)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors',
                          p.status === s
                            ? 'bg-[#635BFF] border-[#635BFF] text-white'
                            : 'border-[#E8EAF0] dark:border-[#232C46] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live progress editor */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#172033] dark:text-white">
                    Completion Progress
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#635BFF] dark:text-indigo-400 tabular-nums">
                    {draft}%
                  </span>
                </div>
                {writable ? (
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={draft}
                      onChange={(e) =>
                        setDraftProgress((prev) => ({
                          ...prev,
                          [p.id]: Number(e.target.value),
                        }))
                      }
                      className="flex-1 accent-[#635BFF]"
                    />
                    <button
                      type="button"
                      disabled={draft === p.progress}
                      onClick={() => void commitProgress(p, draft)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#635BFF] text-white hover:bg-[#5248E6] disabled:opacity-40 whitespace-nowrap"
                    >
                      Apply
                    </button>
                  </div>
                ) : (
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#635BFF]"
                      style={{ width: `${Math.max(0, Math.min(100, p.progress))}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Financial & Timeline summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl border border-[#E8EAF0] dark:border-[#232C46]">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Budget</div>
                  <div className="font-mono text-sm font-semibold text-[#172033] dark:text-white mt-1 tabular-nums">
                    {formatCurrency(budget, currency)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-[#E8EAF0] dark:border-[#232C46]">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Spent</div>
                  <div className="font-mono text-sm font-semibold text-[#172033] dark:text-white mt-1 tabular-nums">
                    {formatCurrency(spent, currency)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-[#E8EAF0] dark:border-[#232C46]">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Remaining</div>
                  <div
                    className={cn(
                      'font-mono text-sm font-semibold mt-1 tabular-nums',
                      variance < 0
                        ? 'text-[#E65353] dark:text-rose-400'
                        : 'text-[#16A36A] dark:text-emerald-400'
                    )}
                  >
                    {formatCurrency(variance, currency)}
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-sm border-t border-[#E8EAF0] dark:border-[#232C46] pt-4">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-slate-400">Owner</span>
                  <span className="font-medium text-[#172033] dark:text-white">
                    {p.ownerName || 'Unassigned'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-slate-400">Linked Company</span>
                  <span className="font-medium text-[#172033] dark:text-white">
                    {p.companyName || 'Internal'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-slate-400">Linked Deal</span>
                  <span className="font-medium text-[#172033] dark:text-white">
                    {p.dealTitle || '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-slate-400">Start Date</span>
                  <span className="font-mono text-xs text-[#172033] dark:text-white tabular-nums">
                    {p.startDate ? formatDate(p.startDate) : '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 dark:text-slate-400">Due Date</span>
                  <span
                    className={cn(
                      'font-mono text-xs tabular-nums',
                      overdue
                        ? 'text-[#E65353] dark:text-rose-400 font-semibold'
                        : 'text-[#172033] dark:text-white'
                    )}
                  >
                    {p.dueDate ? formatDate(p.dueDate) : '—'}
                    {overdue ? ' · Overdue' : ''}
                  </span>
                </div>
              </div>

              {p.description && (
                <div className="border-t border-[#E8EAF0] dark:border-[#232C46] pt-4">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Scope & Description
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {p.description}
                  </p>
                </div>
              )}
            </div>
          );
        })()}
      </Drawer>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete project?"
        message={`"${deleteTarget?.name || ''}" will be permanently removed across all connected sessions.`}
        confirmLabel="Delete Project"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
