import { useState, type FormEvent } from 'react';
import { Database, Download, Moon, Sun, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { isAdminRole } from '../lib/utils';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function SettingsPage() {
  const { account, organization, settings, saveOrganization, saveSettings, saveProfile } = useAuth();
  const { leads, contacts, companies, deals, projects, tasks, activities, meetings, campaigns, tickets, loadDemoData, removeDemoData } = useCrmData();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const isAdmin = isAdminRole(account?.role);

  const [orgName, setOrgName] = useState(organization?.name || '');
  const [industry, setIndustry] = useState(organization?.industry || '');
  const [website, setWebsite] = useState(organization?.website || '');
  const [phone, setPhone] = useState(organization?.phone || '');
  const [address, setAddress] = useState(organization?.address || '');
  const [currency, setCurrency] = useState(settings?.currency || organization?.currency || 'USD');
  const [fiscalYearStart, setFiscalYearStart] = useState(settings?.fiscalYearStart || 'January');
  const [notifyOnNewLead, setNotifyOnNewLead] = useState(settings?.notifyOnNewLead ?? true);
  const [notifyOnDealWon, setNotifyOnDealWon] = useState(settings?.notifyOnDealWon ?? true);
  const [notifyOnOverdueTask, setNotifyOnOverdueTask] = useState(settings?.notifyOnOverdueTask ?? true);
  const [notifyOnTicketAssigned, setNotifyOnTicketAssigned] = useState(settings?.notifyOnTicketAssigned ?? true);
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busyDemo, setBusyDemo] = useState(false);

  const handleSaveOrg = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      await saveOrganization({ name: orgName, industry, website, phone, address, currency });
      await saveSettings({
        companyName: orgName,
        currency,
        fiscalYearStart,
        notifyOnNewLead,
        notifyOnDealWon,
        notifyOnOverdueTask,
        notifyOnTicketAssigned,
      });
      toast.success('Workspace settings saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      organization: organization?.name,
      leads,
      contacts,
      companies,
      deals,
      projects,
      tasks,
      activities,
      meetings,
      campaigns,
      tickets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zeora-crm-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Workspace backup exported as JSON.');
  };

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Configure your organization profile, currency, notification preferences, appearance, and data exports."
      />

      <div className="space-y-6 max-w-3xl">
        <form onSubmit={handleSaveOrg} className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#172033] dark:text-white">Company Profile & General</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAdmin ? 'Changes apply to your entire workspace.' : 'Only Admins can update workspace settings.'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Organization Name</label>
              <input disabled={!isAdmin} value={orgName} onChange={(e) => setOrgName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Industry</label>
              <input disabled={!isAdmin} value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Default Currency</label>
              <select disabled={!isAdmin} value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputCls}>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
                <option value="SGD">SGD (S$)</option>
                <option value="AUD">AUD (A$)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Fiscal Year Start</label>
              <select disabled={!isAdmin} value={fiscalYearStart} onChange={(e) => setFiscalYearStart(e.target.value)} className={inputCls}>
                <option value="January">January</option>
                <option value="April">April</option>
                <option value="July">July</option>
                <option value="October">October</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Website</label>
              <input disabled={!isAdmin} value={website} onChange={(e) => setWebsite(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone</label>
              <input disabled={!isAdmin} value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Address</label>
              <input disabled={!isAdmin} value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E8EAF0] dark:border-[#232C46]">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white mb-3">Notification Preferences</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                ['New lead assigned', notifyOnNewLead, setNotifyOnNewLead],
                ['Deal marked Closed Won', notifyOnDealWon, setNotifyOnDealWon],
                ['Overdue task reminder', notifyOnOverdueTask, setNotifyOnOverdueTask],
                ['Support ticket assigned', notifyOnTicketAssigned, setNotifyOnTicketAssigned],
              ].map(([label, val, setter]) => (
                <label key={label as string} className="flex items-center gap-2.5 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    disabled={!isAdmin}
                    checked={val as boolean}
                    onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                  />
                  <span>{label as string}</span>
                </label>
              ))}
            </div>
          </div>

          {isAdmin && (
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white">
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          )}
        </form>

        {/* Appearance */}
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#172033] dark:text-white">Appearance</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Choose your preferred workspace theme.</p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46]">
            <button
              type="button"
              onClick={async () => {
                setTheme('light');
                await saveProfile({ theme: 'light' });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${theme === 'light' ? 'bg-white text-[#172033] shadow-sm' : 'text-slate-500'}`}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
            <button
              type="button"
              onClick={async () => {
                setTheme('dark');
                await saveProfile({ theme: 'dark' });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${theme === 'dark' ? 'bg-[#635BFF] text-white' : 'text-slate-500'}`}
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
          </div>
        </div>

        {/* Data & Demo Controls */}
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#172033] dark:text-white">Data Export & Demo Workspace</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Download your full organization dataset or manage labeled Demo records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" /> Export Full JSON Backup
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  disabled={busyDemo}
                  onClick={async () => {
                    setBusyDemo(true);
                    try {
                      await loadDemoData();
                      toast.success('Demo dataset loaded.');
                    } finally {
                      setBusyDemo(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E8EAF0] dark:border-[#232C46] text-[#635BFF] dark:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30"
                >
                  <Database className="w-3.5 h-3.5" /> Load Demo Records
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-900/60 text-[#E65353] hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear Demo Records
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all demo records?"
        message="Only records flagged as Demo will be removed. Your real business records remain untouched."
        confirmLabel="Clear Demo Data"
        loading={busyDemo}
        onConfirm={async () => {
          setBusyDemo(true);
          try {
            const count = await removeDemoData();
            setConfirmClear(false);
            toast.success(`Removed ${count} demo record(s).`);
          } finally {
            setBusyDemo(false);
          }
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
