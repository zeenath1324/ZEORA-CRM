import { useState, type FormEvent } from 'react';
import { Plus, Shield, Trash2, UserPlus } from 'lucide-react';
import { StatusText } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { createInvite, updateMemberAdmin } from '../lib/crmService';
import { formatCurrency, getInitials, isAdminRole } from '../lib/utils';
import { ROLE_LABELS, type OrgMember, type TeamInvite, type UserRole } from '../types/crm';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function TeamPage() {
  const { account, organization } = useAuth();
  const { members, invites, leads, deals, currency, refreshAll, removeItem } = useCrmData();
  const toast = useToast();
  const isAdmin = isAdminRole(account?.role);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamInvite['role']>('sales_executive');
  const [saving, setSaving] = useState(false);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!organization || !account || !inviteEmail.trim()) return;
    setSaving(true);
    try {
      await createInvite(organization.id, account.uid, account.displayName, inviteEmail, inviteRole);
      setInviteOpen(false);
      setInviteEmail('');
      toast.success('Team invitation recorded.');
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send invite.');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (member: OrgMember, role: UserRole) => {
    if (!organization || !isAdmin) return;
    try {
      await updateMemberAdmin(organization.id, member.id, { role });
      toast.success(`Updated ${member.displayName}'s role to ${ROLE_LABELS[role]}.`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update role.');
    }
  };

  const handleToggleActive = async (member: OrgMember) => {
    if (!organization || !isAdmin || member.uid === account?.uid) return;
    try {
      await updateMemberAdmin(organization.id, member.id, { active: !member.active });
      toast.success(member.active ? `${member.displayName} deactivated.` : `${member.displayName} activated.`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update member status.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Team Management"
        description="Manage organization members, RBAC permissions, invitations, and sales rep performance."
        actions={
          isAdmin ? (
            <button type="button" onClick={() => setInviteOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white">
              <UserPlus className="w-3.5 h-3.5" />
              Invite Member
            </button>
          ) : undefined
        }
      />

      <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46]">
          <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
            Active Team Roster ({members.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Leads</th>
                <th className="py-3 px-4 text-right">Deals Won</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
              {members.map((m) => {
                const leadCount = leads.filter((l) => l.assignedTo === m.uid).length;
                const wonVal = deals
                  .filter((d) => d.ownerId === m.uid && (d.status === 'Won' || d.stage === 'Closed Won'))
                  .reduce((s, d) => s + Number(d.value || 0), 0);
                return (
                  <tr key={m.id}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {m.photoURL ? (
                          <img src={m.photoURL} alt={m.displayName} referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#635BFF]/15 text-[#635BFF] text-xs font-semibold flex items-center justify-center">
                            {getInitials(m.displayName)}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-[#172033] dark:text-white">{m.displayName}</div>
                          <div className="text-xs text-slate-400">{m.title || 'Team Member'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {isAdmin && m.uid !== account?.uid ? (
                        <select
                          value={m.role}
                          onChange={(e) => void handleRoleChange(m, e.target.value as UserRole)}
                          className="px-2 py-1 text-xs rounded border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#0F172A]"
                        >
                          {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {ROLE_LABELS[m.role]}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4"><StatusText label={m.active ? 'Active' : 'Inactive'} /></td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{leadCount}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#16A36A] tabular-nums">
                      {formatCurrency(wonVal, currency)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isAdmin && m.uid !== account?.uid && (
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(m)}
                          className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
                        >
                          {m.active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isAdmin && (
        <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl overflow-hidden mb-6">
          <div className="px-5 py-4 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
              Pending Invitations ({invites.length})
            </h2>
            <button type="button" onClick={() => setInviteOpen(true)} className="inline-flex items-center gap-1 text-xs font-medium text-[#635BFF]">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          {invites.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No pending invitations.</div>
          ) : (
            <div className="divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
              {invites.map((inv) => (
                <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="font-medium text-[#172033] dark:text-white">{inv.email}</div>
                    <div className="text-slate-400">{ROLE_LABELS[inv.role]} · Invited by {inv.invitedByName || 'Admin'}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusText label={inv.status} />
                    <button
                      type="button"
                      onClick={async () => {
                        await removeItem('team_invites', inv.id);
                        toast.success('Invitation removed.');
                        await refreshAll();
                      }}
                      className="p-1 text-slate-400 hover:text-[#E65353]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Role Matrix */}
      <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Shield className="w-4 h-4 text-[#635BFF]" />
          <h3 className="text-sm font-semibold text-[#172033] dark:text-white">Role Permissions Matrix (Enforced by Firestore Rules)</h3>
        </div>
        <div className="overflow-x-auto text-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E8EAF0] dark:border-[#232C46] text-slate-500">
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 px-3">CRM Records</th>
                <th className="py-2 px-3">Pipeline & Support</th>
                <th className="py-2 px-3">Team & Settings</th>
                <th className="py-2 px-3">Automation Rules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAF0] dark:divide-[#232C46] text-slate-600 dark:text-slate-300">
              {[
                ['Super Admin / Admin', 'Read & Write', 'Full Access', 'Manage', 'Create / Edit / Toggle'],
                ['Sales Manager', 'Read & Write', 'Full Access', 'View only', 'Trigger'],
                ['Sales Executive', 'Read & Write', 'Full Access', 'View only', 'Trigger'],
                ['Support Agent', 'Read & Write', 'Full Access', 'View only', 'Trigger'],
                ['Viewer', 'Read only', 'Read only', 'No access', 'View only'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="py-2.5 pr-4 font-medium text-[#172033] dark:text-white whitespace-nowrap">{row[0]}</td>
                  <td className="py-2.5 px-3">{row[1]}</td>
                  <td className="py-2.5 px-3">{row[2]}</td>
                  <td className="py-2.5 px-3">{row[3]}</td>
                  <td className="py-2.5 px-3">{row[4]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Team Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Invitations are securely logged under your organization. Outbound invite emails require connecting a transactional mail provider.
          </p>
          <div>
            <label className="block text-xs font-medium mb-1">Work Email *</label>
            <input type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Assigned Role</label>
            <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as TeamInvite['role'])} className={inputCls}>
              <option value="admin">Admin</option>
              <option value="sales_manager">Sales Manager</option>
              <option value="sales_executive">Sales Executive</option>
              <option value="support_agent">Support Agent</option>
              <option value="viewer">Viewer</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-[#E8EAF0] dark:border-[#232C46]">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] text-white">Save Invitation</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
