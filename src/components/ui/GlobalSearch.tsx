import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Briefcase, Building2, CheckSquare, FolderKanban, Search, UserCheck, Users, X } from 'lucide-react';
import { useCrmData } from '../../context/CrmDataContext';
import { formatCurrency } from '../../lib/utils';
import type { PageRoute } from '../../types/crm';

export function GlobalSearch({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: PageRoute) => void;
}) {
  const { leads, contacts, companies, deals, projects, tasks, currency } = useCrmData();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (s?: string) => (s || '').toLowerCase().includes(q);

    const leadHits = leads
      .filter((l) => !q || match(l.firstName) || match(l.lastName) || match(l.email) || match(l.company))
      .slice(0, 4)
      .map((l) => ({
        id: l.id,
        title: `${l.firstName} ${l.lastName || ''}`.trim(),
        subtitle: `${l.company || 'No company'} · ${l.status}`,
        route: 'leads' as PageRoute,
        icon: UserCheck,
        group: 'Leads',
      }));

    const contactHits = contacts
      .filter((c) => !q || match(c.fullName) || match(c.email) || match(c.companyName))
      .slice(0, 4)
      .map((c) => ({
        id: c.id,
        title: c.fullName,
        subtitle: `${c.companyName || 'Contact'} · ${c.email || c.status}`,
        route: 'contacts' as PageRoute,
        icon: Users,
        group: 'Contacts',
      }));

    const companyHits = companies
      .filter((c) => !q || match(c.name) || match(c.industry))
      .slice(0, 4)
      .map((c) => ({
        id: c.id,
        title: c.name,
        subtitle: `${c.industry || 'Account'} · ${c.employeeSize || '—'}`,
        route: 'companies' as PageRoute,
        icon: Building2,
        group: 'Companies',
      }));

    const dealHits = deals
      .filter((d) => !q || match(d.title) || match(d.companyName) || match(d.stage))
      .slice(0, 4)
      .map((d) => ({
        id: d.id,
        title: d.title,
        subtitle: `${formatCurrency(d.value, currency)} · ${d.stage}`,
        route: 'deals' as PageRoute,
        icon: Briefcase,
        group: 'Deals',
      }));

    const projectHits = projects
      .filter(
        (p) =>
          !q ||
          match(p.name) ||
          match(p.projectCode) ||
          match(p.companyName) ||
          match(p.dealTitle)
      )
      .slice(0, 4)
      .map((p) => ({
        id: p.id,
        title: p.name,
        subtitle: `${p.status} · ${p.progress}% · ${p.companyName || 'Internal'}`,
        route: 'projects' as PageRoute,
        icon: FolderKanban,
        group: 'Projects',
      }));

    const taskHits = tasks
      .filter((t) => !q || match(t.title) || match(t.relatedName))
      .slice(0, 4)
      .map((t) => ({
        id: t.id,
        title: t.title,
        subtitle: `${t.status} · Due ${t.dueDate || '—'}`,
        route: 'tasks' as PageRoute,
        icon: CheckSquare,
        group: 'Tasks',
      }));

    return [...leadHits, ...contactHits, ...companyHits, ...dealHits, ...projectHits, ...taskHits].slice(0, 14);
  }, [query, leads, contacts, companies, deals, projects, tasks, currency]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-24 p-4">
      <div className="absolute inset-0 bg-[#0B1020]/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E8EAF0] dark:border-[#232C46]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search leads, contacts, companies, deals, projects, or tasks..."
            className="flex-1 bg-transparent text-sm text-[#172033] dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-[#172033] dark:hover:text-white"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching records found for "{query}".
            </div>
          ) : (
            results.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={`${item.group}_${item.id}`}
                  type="button"
                  onClick={() => {
                    onNavigate(item.route);
                    onClose();
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-[#635BFF] dark:text-indigo-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.group} · {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
