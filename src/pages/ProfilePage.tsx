import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { PageHeader } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getInitials } from '../lib/utils';
import { ROLE_LABELS, TEAM_AVATARS } from '../types/crm';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]';

export function ProfilePage() {
  const { account, privateInfo, firebaseUser, saveProfile, resetPassword } = useAuth();
  const toast = useToast();

  const [displayName, setDisplayName] = useState(account?.displayName || '');
  const [title, setTitle] = useState(account?.title || '');
  const [photoURL, setPhotoURL] = useState(account?.photoURL || '');
  const [phone, setPhone] = useState(privateInfo?.phone || '');
  const [timezone, setTimezone] = useState(
    privateInfo?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      await saveProfile(
        { displayName: displayName.trim(), title: title.trim(), photoURL: photoURL.trim() },
        { phone: phone.trim(), timezone: timezone.trim() }
      );
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Profile"
        description="Manage your public workspace identity and private contact preferences."
      />

      <form onSubmit={handleSave} className="max-w-2xl bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#E8EAF0] dark:border-[#232C46]">
          {photoURL ? (
            <img
              src={photoURL}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border border-[#E8EAF0] dark:border-[#232C46]"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#635BFF] text-white text-xl font-semibold flex items-center justify-center">
              {getInitials(displayName)}
            </div>
          )}
          <div>
            <div className="text-base font-semibold text-[#172033] dark:text-white">{account?.displayName}</div>
            <div className="text-xs text-slate-500 mt-0.5">
              {account ? ROLE_LABELS[account.role] : 'Member'} · {privateInfo?.email || firebaseUser?.email}
            </div>
            <div className="flex items-center gap-2 mt-3">
              {TEAM_AVATARS.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setPhotoURL(url)}
                  className={`rounded-full p-0.5 border-2 transition-colors ${photoURL === url ? 'border-[#635BFF]' : 'border-transparent hover:border-slate-300'}`}
                  title={`Select portrait ${idx + 1}`}
                >
                  <img src={url} alt={`Avatar preset ${idx + 1}`} referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Display Name *</label>
            <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Job Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Private Phone (Isolated PII)</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Timezone</label>
            <input value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="pt-4 border-t border-[#E8EAF0] dark:border-[#232C46] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={async () => {
              const email = privateInfo?.email || firebaseUser?.email;
              if (!email) return;
              try {
                await resetPassword(email);
                toast.success('Password reset link sent to your email.');
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Unable to send reset email.');
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#635BFF]"
          >
            <KeyRound className="w-4 h-4" />
            Send password reset email
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white">
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
