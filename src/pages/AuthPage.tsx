import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { ZeoraLogo } from '../components/ui/ZeoraLogo';
import { useAuth } from '../context/AuthContext';

type Mode = 'login' | 'register' | 'forgot';

export function AuthPage() {
  const {
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resetPassword,
    needsVerification,
    resendVerification,
    refreshWorkspace,
    logout,
    authError,
    clearAuthError,
    firebaseUser,
  } = useAuth();

  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [orgName, setOrgName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const switchMode = (next: Mode) => {
    setMode(next);
    setMessage(null);
    clearAuthError();
  };

  const handleGoogle = async () => {
    setSubmitting(true);
    setMessage(null);
    try {
      await signInWithGoogle();
    } catch {
      // handled in context
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    clearAuthError();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'register') {
        await registerWithEmail(name, orgName, email, password);
        setMessage('Account created. Check your inbox to verify your email address before continuing.');
      } else {
        await resetPassword(email);
        setMessage('Password reset instructions have been sent to your email address.');
      }
    } catch {
      // displayed via authError
    } finally {
      setSubmitting(false);
    }
  };

  if (needsVerification && firebaseUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] dark:bg-[#0B1020] p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-2xl p-8">
          <ZeoraLogo />
          <div className="mt-6 flex items-center gap-2.5 text-[#635BFF]">
            <Mail className="w-5 h-5" />
            <h1 className="text-xl font-bold text-[#172033] dark:text-white">Verify your email</h1>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
            For workspace security, please click the verification link sent to{' '}
            <strong className="text-[#172033] dark:text-white">{firebaseUser.email}</strong> before accessing CRM records.
          </p>
          {message && (
            <div className="mt-4 text-xs text-[#16A36A] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3 py-2">
              {message}
            </div>
          )}
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={async () => {
                setSubmitting(true);
                await refreshWorkspace();
                setSubmitting(false);
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              {submitting ? 'Checking...' : "I've verified my email"}
            </button>
            <button
              type="button"
              onClick={async () => {
                await resendVerification();
                setMessage('Verification email resent.');
              }}
              className="w-full py-2.5 px-4 rounded-lg border border-[#E8EAF0] dark:border-[#232C46] text-sm font-medium text-[#172033] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Resend verification email
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="w-full py-2 text-xs font-medium text-slate-500 hover:text-[#172033] dark:hover:text-white"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-white dark:bg-[#0B1020]">
      {/* Left Architectural Visual Panel */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#172033] items-stretch">
        <img
          src="/src/assets/images/zeora_login_visual_1797872392118.jpg"
          alt="Modern enterprise workspace architecture"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1020]/90 via-[#172033]/55 to-[#172033]/35" />
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div>
            <div className="flex items-center gap-2.5 text-white">
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <rect width="32" height="32" rx="8" fill="#635BFF" />
                <path
                  d="M9 10.5H23L12.5 21.5H23"
                  stroke="#FFFFFF"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="22.5" cy="10.5" r="2" fill="#A5B4FC" />
              </svg>
              <span className="font-display font-bold text-xl tracking-tight">ZEORA CRM</span>
            </div>
          </div>

          <div className="max-w-lg">
            <h1 className="text-4xl font-bold text-white tracking-tight leading-[1.15] text-balance">
              Every customer relationship, pipeline stage, and workflow in one calm workspace.
            </h1>
            <p className="text-sm text-slate-200/90 mt-4 leading-relaxed">
              Manage leads, accounts, Kanban sales pipelines, support tickets, campaigns, and team permissions backed by live multi-tenant Cloud Firestore isolation.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
              <div>
                <div className="font-mono text-xl font-semibold text-white">15+</div>
                <div className="text-xs text-slate-300 mt-0.5">CRM Modules</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-white">6</div>
                <div className="text-xs text-slate-300 mt-0.5">RBAC Roles</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-white">Live</div>
                <div className="text-xs text-slate-300 mt-0.5">Cloud Firestore</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12 bg-[#F6F7FB] dark:bg-[#0B1020]">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden mb-8">
            <ZeoraLogo />
          </div>

          <div className="bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-2xl p-8">
            <h2 className="text-2xl font-bold text-[#172033] dark:text-white tracking-tight">
              {mode === 'login' && 'Sign in to ZEORA CRM'}
              {mode === 'register' && 'Create your workspace'}
              {mode === 'forgot' && 'Reset your password'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
              {mode === 'login' && 'Access your team pipeline, contacts, and reports.'}
              {mode === 'register' && 'Set up an isolated multi-tenant CRM organization.'}
              {mode === 'forgot' && 'We will send a password reset link to your email.'}
            </p>

            {mode !== 'forgot' && (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogle}
                  className="mt-6 w-full py-2.5 px-4 rounded-lg border border-[#E8EAF0] dark:border-[#232C46] bg-white dark:bg-[#0F172A] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-[#172033] dark:text-white flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                  <div className="flex-1 h-px bg-[#E8EAF0] dark:bg-[#232C46]" />
                  <span>or continue with email</span>
                  <div className="flex-1 h-px bg-[#E8EAF0] dark:bg-[#232C46]" />
                </div>
              </>
            )}

            {authError && (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/60 text-xs text-[#E65353] dark:text-rose-300 leading-relaxed">
                {authError}
              </div>
            )}

            {message && (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900/60 text-xs text-[#16A36A] dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Organization Name
                    </label>
                    <input
                      type="text"
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="Acme Global Sales"
                      className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                />
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign in'
                  : mode === 'register'
                  ? 'Create workspace'
                  : 'Send reset link'}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
              {mode === 'login' && (
                <>
                  New to ZEORA?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-[#635BFF] dark:text-indigo-400 hover:underline"
                  >
                    Create an account
                  </button>
                </>
              )}
              {mode !== 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-[#635BFF] dark:text-indigo-400 hover:underline"
                >
                  Back to sign in
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Protected by Firebase Authentication & multi-tenant security rules</span>
          </div>
        </div>
      </div>
    </div>
  );
}
