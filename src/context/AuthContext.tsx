import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  bootstrapWorkspace,
  fetchUserWorkspace,
  updateOrgDoc,
  updateSettingsDoc,
  updateUserProfile,
} from '../lib/crmService';
import type { Organization, OrgSettings, UserAccount, UserPrivateInfo } from '../types/crm';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  firebaseUser: User | null;
  account: UserAccount | null;
  privateInfo: UserPrivateInfo | null;
  organization: Organization | null;
  settings: OrgSettings | null;
  authReady: boolean;
  workspaceLoading: boolean;
  needsVerification: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, orgName: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  saveOrganization: (updates: Partial<Organization>) => Promise<void>;
  saveSettings: (updates: Partial<OrgSettings>) => Promise<void>;
  saveProfile: (
    accountUpdates: { displayName?: string; title?: string; photoURL?: string; theme?: 'light' | 'dark' },
    privateUpdates?: { phone?: string; timezone?: string; notificationsEnabled?: boolean }
  ) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyAuthError(err: unknown): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Please use Continue with Google or enable Email/Password.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please double-check your credentials.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [settings, setSettings] = useState<OrgSettings | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadWorkspace = useCallback(
    async (user: User) => {
      if (!user.emailVerified) {
        setAccount(null);
        setPrivateInfo(null);
        setOrganization(null);
        setSettings(null);
        return;
      }
      setWorkspaceLoading(true);
      try {
        const ws = await fetchUserWorkspace(user.uid);
        if (ws.account && ws.organization) {
          setAccount(ws.account);
          setPrivateInfo(ws.privateInfo);
          setOrganization(ws.organization);
          setSettings(ws.settings);
          if (ws.account.theme === 'dark' || ws.account.theme === 'light') {
            setTheme(ws.account.theme);
          }
        } else {
          const pendingOrg = sessionStorage.getItem('zeora_pending_org') || undefined;
          sessionStorage.removeItem('zeora_pending_org');
          const created = await bootstrapWorkspace({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'Workspace Owner',
            photoURL: user.photoURL || '',
            orgName: pendingOrg,
          });
          setAccount(created.account);
          setPrivateInfo(created.privateInfo);
          setOrganization(created.organization);
          setSettings(created.settings);
        }
      } catch (err) {
        console.error('Failed to load workspace:', err);
        setAuthError(err instanceof Error ? err.message : 'Unable to load your workspace.');
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [setTheme]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await loadWorkspace(user);
      } else {
        setAccount(null);
        setPrivateInfo(null);
        setOrganization(null);
        setSettings(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadWorkspace]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(friendlyAuthError(err));
      throw err;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const msg = friendlyAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const registerWithEmail = async (name: string, orgName: string, email: string, password: string) => {
    setAuthError(null);
    try {
      if (orgName.trim()) {
        sessionStorage.setItem('zeora_pending_org', orgName.trim());
      }
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      await sendEmailVerification(cred.user);
    } catch (err) {
      const msg = friendlyAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const resetPassword = async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const msg = friendlyAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshWorkspace = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setFirebaseUser(auth.currentUser);
    await loadWorkspace(auth.currentUser);
  };

  const saveOrganization = async (updates: Partial<Organization>) => {
    if (!organization) return;
    await updateOrgDoc(organization.id, updates);
    setOrganization((prev) => (prev ? { ...prev, ...updates } : prev));
  };

  const saveSettings = async (updates: Partial<OrgSettings>) => {
    if (!organization || !account) return;
    await updateSettingsDoc(organization.id, account.uid, updates);
    setSettings((prev) => (prev ? { ...prev, ...updates } : prev));
  };

  const saveProfile = async (
    accountUpdates: { displayName?: string; title?: string; photoURL?: string; theme?: 'light' | 'dark' },
    privateUpdates?: { phone?: string; timezone?: string; notificationsEnabled?: boolean }
  ) => {
    if (!account || !organization) return;
    await updateUserProfile(account.uid, organization.id, accountUpdates, privateUpdates);
    setAccount((prev) => (prev ? { ...prev, ...accountUpdates } : prev));
    if (privateUpdates) {
      setPrivateInfo((prev) => (prev ? { ...prev, ...privateUpdates } : prev));
    }
  };

  const needsVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        account,
        privateInfo,
        organization,
        settings,
        authReady,
        workspaceLoading,
        needsVerification,
        authError,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resetPassword,
        resendVerification,
        logout,
        refreshWorkspace,
        saveOrganization,
        saveSettings,
        saveProfile,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
