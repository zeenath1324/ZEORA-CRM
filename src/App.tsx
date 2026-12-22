import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { ZeoraLogo } from './components/ui/ZeoraLogo';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CrmDataProvider } from './context/CrmDataContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { AuthPage } from './pages/AuthPage';
import { AutomationPage } from './pages/AutomationPage';
import { CalendarPage } from './pages/CalendarPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CommunicationsPage } from './pages/CommunicationsPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { ContactsPage } from './pages/ContactsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DealsPage } from './pages/DealsPage';
import { LeadsPage } from './pages/LeadsPage';
import { LiveMonitorPage } from './pages/LiveMonitorPage';
import { PipelinePage } from './pages/PipelinePage';
import { ProfilePage } from './pages/ProfilePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SupportPage } from './pages/SupportPage';
import { TasksPage } from './pages/TasksPage';
import { TeamPage } from './pages/TeamPage';
import type { PageRoute } from './types/crm';

const VALID_ROUTES: PageRoute[] = [
  'dashboard',
  'live',
  'leads',
  'contacts',
  'companies',
  'deals',
  'pipeline',
  'projects',
  'tasks',
  'calendar',
  'activities',
  'communications',
  'campaigns',
  'support',
  'reports',
  'team',
  'automation',
  'settings',
  'profile',
];

function getInitialRoute(): PageRoute {
  const hash = window.location.hash.replace(/^#\/?/, '') as PageRoute;
  return VALID_ROUTES.includes(hash) ? hash : 'dashboard';
}

function CrmAppRouter() {
  const { firebaseUser, account, authReady, workspaceLoading, needsVerification } = useAuth();
  const [route, setRoute] = useState<PageRoute>(getInitialRoute);

  useEffect(() => {
    const onHash = () => setRoute(getInitialRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (next: PageRoute) => {
    setRoute(next);
    window.location.hash = next === 'dashboard' ? '' : `#/${next}`;
  };

  if (!authReady || (firebaseUser && !needsVerification && workspaceLoading)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F6F7FB] dark:bg-[#0B1020] gap-4">
        <ZeoraLogo />
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading workspace...</p>
      </div>
    );
  }

  if (!firebaseUser || needsVerification || !account) {
    return <AuthPage />;
  }

  const renderPage = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardPage onNavigate={navigate} />;
      case 'live':
        return <LiveMonitorPage onNavigate={navigate} />;
      case 'leads':
        return <LeadsPage />;
      case 'contacts':
        return <ContactsPage />;
      case 'companies':
        return <CompaniesPage />;
      case 'deals':
        return <DealsPage />;
      case 'pipeline':
        return <PipelinePage onNavigate={navigate} />;
      case 'projects':
        return <ProjectsPage />;
      case 'tasks':
        return <TasksPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'activities':
        return <ActivitiesPage />;
      case 'communications':
        return <CommunicationsPage />;
      case 'campaigns':
        return <CampaignsPage />;
      case 'support':
        return <SupportPage />;
      case 'reports':
        return <ReportsPage />;
      case 'team':
        return <TeamPage />;
      case 'automation':
        return <AutomationPage />;
      case 'settings':
        return <SettingsPage />;
      case 'profile':
        return <ProfilePage />;
      default:
        return <DashboardPage onNavigate={navigate} />;
    }
  };

  return (
    <CrmDataProvider>
      <AppShell route={route} onNavigate={navigate}>
        {renderPage()}
      </AppShell>
    </CrmDataProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CrmAppRouter />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
