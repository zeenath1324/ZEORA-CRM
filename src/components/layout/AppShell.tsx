import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CheckCheck,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  KanbanSquare,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Radio,
  Search,
  Settings,
  Sun,
  User,
  UserCheck,
  Users,
  UsersRound,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCrmData } from '../../context/CrmDataContext';
import { useTheme } from '../../context/ThemeContext';
import { cn, formatDate, getInitials } from '../../lib/utils';
import { ROLE_LABELS, type PageRoute } from '../../types/crm';
import { GlobalSearch } from '../ui/GlobalSearch';
import { ZeoraLogo } from '../ui/ZeoraLogo';

interface NavGroup {
  label: string;
  items: { id: PageRoute; label: string; icon: typeof LayoutDashboard }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'live', label: 'Live Monitor', icon: Radio },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Sales',
    items: [
      { id: 'leads', label: 'Leads', icon: UserCheck },
      { id: 'contacts', label: 'Contacts', icon: Users },
      { id: 'companies', label: 'Companies', icon: Building2 },
      { id: 'deals', label: 'Deals', icon: Briefcase },
      { id: 'pipeline', label: 'Pipeline', icon: KanbanSquare },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'projects', label: 'Projects', icon: FolderKanban },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare },
      { id: 'calendar', label: 'Calendar', icon: Calendar },
      { id: 'activities', label: 'Activities', icon: Activity },
      { id: 'communications', label: 'Communications', icon: MessageSquare },
    ],
  },
  {
    label: 'Growth & Support',
    items: [
      { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
      { id: 'support', label: 'Support', icon: LifeBuoy },
      { id: 'automation', label: 'Automation', icon: Zap },
    ],
  },
  {
    label: 'Administration',
    items: [
      { id: 'team', label: 'Team', icon: UsersRound },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<PageRoute, string> = {
  dashboard: 'Dashboard',
  live: 'Live Monitor',
  leads: 'Leads',
  contacts: 'Contacts',
  companies: 'Companies',
  deals: 'Deals',
  pipeline: 'Sales Pipeline',
  projects: 'Projects',
  tasks: 'Tasks',
  calendar: 'Calendar & Meetings',
  activities: 'Activities',
  communications: 'Communications',
  campaigns: 'Campaigns',
  support: 'Support Tickets',
  reports: 'Reports & Analytics',
  team: 'Team Management',
  automation: 'Automation',
  settings: 'Settings',
  profile: 'Profile',
};

export function AppShell({
  route,
  onNavigate,
  children,
}: {
  route: PageRoute;
  onNavigate: (r: PageRoute) => void;
  children: ReactNode;
}) {
  const { account, organization, logout, saveProfile } = useAuth();
  const { notifications, markAllNotificationsRead, liveState } = useCrmData();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const liveBadge = {
    live: { label: 'Live', dot: 'bg-[#16A36A]', text: 'text-[#16A36A] dark:text-emerald-400' },
    cached: { label: 'Cached', dot: 'bg-[#F4A340]', text: 'text-[#C27803] dark:text-amber-400' },
    connecting: {
      label: 'Syncing',
      dot: 'bg-[#F4A340] animate-pulse',
      text: 'text-[#C27803] dark:text-amber-400',
    },
    error: { label: 'Offline', dot: 'bg-[#E65353]', text: 'text-[#E65353] dark:text-rose-400' },
  }[liveState];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleThemeToggle = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    try {
      await saveProfile({ theme: next });
    } catch {
      // local preference still saved
    }
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div
        className={cn(
          'h-16 px-4 flex items-center justify-between border-b border-[#E8EAF0] dark:border-[#232C46] shrink-0',
          collapsed && !isMobile && 'px-0 justify-center'
        )}
      >
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            setMobileOpen(false);
          }}
          className="focus:outline-none"
        >
          <ZeoraLogo collapsed={collapsed && !isMobile} />
        </button>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-slate-500 hover:text-[#172033] dark:hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileOpen(false);
                    }}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap',
                      collapsed && !isMobile && 'justify-center px-0',
                      active
                        ? 'bg-[#635BFF]/10 text-[#635BFF] dark:bg-[#635BFF]/20 dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-[#172033] dark:hover:text-white'
                    )}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!isMobile && (
        <div className="p-3 border-t border-[#E8EAF0] dark:border-[#232C46] shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="w-full flex items-center justify-center gap-2 py-2 px-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F7FB] dark:bg-[#0B1020] text-[#172033] dark:text-[#E8ECF5]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-white dark:bg-[#131A2E] border-r border-[#E8EAF0] dark:border-[#232C46] transition-[width] duration-200',
          collapsed ? 'w-[72px]' : 'w-[248px]'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[85] lg:hidden flex">
          <div className="absolute inset-0 bg-[#0B1020]/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-[264px] max-w-[82vw] h-full bg-white dark:bg-[#131A2E] border-r border-[#E8EAF0] dark:border-[#232C46] shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#131A2E]/95 backdrop-blur-sm border-b border-[#E8EAF0] dark:border-[#232C46] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 truncate max-w-[180px]">
                {organization?.name || 'Workspace'}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600">/</span>
              <span className="font-semibold text-[#172033] dark:text-white truncate">
                {ROUTE_TITLES[route]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('live')}
              title="Open real-time Live Monitor"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E8EAF0] dark:border-[#232C46] hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors whitespace-nowrap"
              aria-label={`Real-time sync status: ${liveBadge.label}`}
            >
              <span className={cn('w-2 h-2 rounded-full shrink-0', liveBadge.dot)} />
              <span className={cn('text-xs font-medium', liveBadge.text)}>{liveBadge.label}</span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E8EAF0] dark:border-[#232C46] text-xs text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 transition-colors whitespace-nowrap"
              aria-label="Global search"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Search CRM...</span>
              <span className="hidden md:inline font-mono text-[10px] text-slate-400 pl-2">⌘K</span>
            </button>

            <button
              type="button"
              onClick={handleThemeToggle}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E65353] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] z-40 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl shadow-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E8EAF0] dark:border-[#232C46] flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#172033] dark:text-white">
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#635BFF] dark:text-indigo-400 hover:underline"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#E8EAF0] dark:divide-[#232C46]">
                      {notifications.length === 0 ? (
                        <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                          You are all caught up.
                        </div>
                      ) : (
                        notifications.slice(0, 12).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (n.relatedModule) {
                                onNavigate(n.relatedModule as PageRoute);
                              }
                              setNotifOpen(false);
                            }}
                            className={cn(
                              'w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors',
                              !n.read && 'bg-[#635BFF]/[0.04] dark:bg-[#635BFF]/10'
                            )}
                          >
                            <div className="text-xs font-semibold text-[#172033] dark:text-white">
                              {n.title}
                            </div>
                            {n.message && (
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                {n.message}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                              {formatDate(n.createdAt, 'MMM d, h:mm a')}
                              {!n.read ? ' · Unread' : ''}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Account menu"
              >
                {account?.photoURL ? (
                  <img
                    src={account.photoURL}
                    alt={account.displayName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-[#E8EAF0] dark:border-[#232C46]"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#635BFF] text-white text-xs font-semibold flex items-center justify-center">
                    {getInitials(account?.displayName)}
                  </div>
                )}
                <span className="hidden sm:inline text-xs font-medium text-[#172033] dark:text-white max-w-[120px] truncate">
                  {account?.displayName || 'User'}
                </span>
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 z-40 bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-xl shadow-xl py-1.5 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#E8EAF0] dark:border-[#232C46]">
                      <div className="text-sm font-semibold text-[#172033] dark:text-white truncate">
                        {account?.displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {account ? ROLE_LABELS[account.role] : 'Member'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('profile');
                        setProfileOpen(false);
                      }}
                      className="w-full px-4 py-2 flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('settings');
                        setProfileOpen(false);
                      }}
                      className="w-full px-4 py-2 flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      Settings
                    </button>
                    <div className="my-1 border-t border-[#E8EAF0] dark:border-[#232C46]" />
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void logout();
                      }}
                      className="w-full px-4 py-2 flex items-center gap-2.5 text-sm text-[#E65353] hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1480px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={onNavigate} />
    </div>
  );
}
