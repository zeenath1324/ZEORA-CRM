import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { addDays, format } from 'date-fns';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  clearDemoRecords,
  createNotification,
  createRecord,
  deleteRecord,
  logAutomationEvent,
  seedDemoDataset,
  updateRecord,
} from '../lib/crmService';
import { isAdminRole } from '../lib/utils';
import type {
  Activity,
  AutomationLog,
  AutomationRule,
  Campaign,
  CommTemplate,
  Company,
  Contact,
  Deal,
  Lead,
  LiveConnectionState,
  LiveEvent,
  Meeting,
  NotificationItem,
  OrgMember,
  Project,
  Task,
  TeamInvite,
  Ticket,
} from '../types/crm';
import { useAuth } from './AuthContext';

interface CrmDataContextValue {
  loading: boolean;
  error: string | null;
  liveState: LiveConnectionState;
  lastSyncedAt: Date | null;
  liveEvents: LiveEvent[];
  activeStreams: number;
  leads: Lead[];
  contacts: Contact[];
  companies: Company[];
  deals: Deal[];
  projects: Project[];
  tasks: Task[];
  activities: Activity[];
  meetings: Meeting[];
  campaigns: Campaign[];
  tickets: Ticket[];
  notifications: NotificationItem[];
  automationRules: AutomationRule[];
  automationLogs: AutomationLog[];
  templates: CommTemplate[];
  members: OrgMember[];
  invites: TeamInvite[];
  currency: string;
  refreshAll: () => Promise<void>;
  clearLiveEvents: () => void;
  loadDemoData: () => Promise<void>;
  removeDemoData: () => Promise<number>;
  runAutomations: (trigger: string, contextLabel: string, refId?: string) => Promise<void>;
  addItem: <T extends Record<string, unknown>>(colName: string, prefix: string, data: T) => Promise<string>;
  patchItem: (colName: string, id: string, updates: Record<string, unknown>) => Promise<void>;
  removeItem: (colName: string, id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const CrmDataContext = createContext<CrmDataContextValue | null>(null);

function extractLabel(colName: string, data: Record<string, unknown>): string {
  const pick =
    data.title ||
    data.name ||
    data.fullName ||
    data.subject ||
    (data.firstName ? `${String(data.firstName)} ${String(data.lastName || '')}`.trim() : '') ||
    data.displayName ||
    data.ruleName ||
    data.email ||
    colName;
  return String(pick).slice(0, 120);
}

export function CrmDataProvider({ children }: { children: ReactNode }) {
  const { account, organization, settings, authReady, refreshWorkspace } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveState, setLiveState] = useState<LiveConnectionState>('connecting');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([]);
  const [activeStreams, setActiveStreams] = useState(0);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>([]);
  const [automationLogs, setAutomationLogs] = useState<AutomationLog[]>([]);
  const [templates, setTemplates] = useState<CommTemplate[]>([]);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [invites, setInvites] = useState<TeamInvite[]>([]);

  const [streamNonce, setStreamNonce] = useState(0);
  const initializedRef = useRef<Set<string>>(new Set());

  const orgId = organization?.id;
  const uid = account?.uid;
  const isAdmin = isAdminRole(account?.role);
  const currency = settings?.currency || organization?.currency || 'USD';

  useEffect(() => {
    if (!authReady || !orgId || !uid) {
      setLeads([]);
      setContacts([]);
      setCompanies([]);
      setDeals([]);
      setProjects([]);
      setTasks([]);
      setActivities([]);
      setMeetings([]);
      setCampaigns([]);
      setTickets([]);
      setNotifications([]);
      setAutomationRules([]);
      setAutomationLogs([]);
      setTemplates([]);
      setMembers([]);
      setInvites([]);
      setActiveStreams(0);
      setLiveState('connecting');
      initializedRef.current.clear();
      return;
    }

    setLoading(true);
    setError(null);
    setLiveState('connecting');
    initializedRef.current.clear();

    const unsubs: Unsubscribe[] = [];
    const firstLoadPending = new Set<string>([
      'leads',
      'contacts',
      'companies',
      'deals',
      'projects',
      'tasks',
      'activities',
      'meetings',
      'campaigns',
      'tickets',
      'notifications',
      'automation_rules',
      'automation_logs',
      'comm_templates',
      'members',
    ]);

    const recordSnapshotSync = (colName: string, fromCache: boolean) => {
      if (firstLoadPending.has(colName)) {
        firstLoadPending.delete(colName);
        if (firstLoadPending.size === 0) {
          setLoading(false);
        }
      }
      if (!fromCache) {
        setLiveState('live');
        setLastSyncedAt(new Date());
      } else {
        setLiveState((prev) => (prev === 'live' ? 'live' : 'cached'));
      }
    };

    const subscribeOrgCol = <T extends { id: string }>(
      colName: string,
      maxItems: number,
      setter: (items: T[]) => void
    ) => {
      const q = query(
        collection(db, colName),
        where('organizationId', '==', orgId),
        limit(maxItems)
      );
      const unsub = onSnapshot(
        q,
        { includeMetadataChanges: true },
        (snapshot) => {
          const items = snapshot.docs.map(
            (d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T)
          );
          setter(items);

          const isReady = initializedRef.current.has(colName);
          if (isReady && !snapshot.metadata.hasPendingWrites) {
            const changes = snapshot.docChanges();
            if (changes.length > 0) {
              const nowIso = new Date().toISOString();
              const incomingEvents: LiveEvent[] = changes.slice(0, 8).map((change) => ({
                id: `${colName}_${change.doc.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                collection: colName,
                label: extractLabel(colName, change.doc.data() as Record<string, unknown>),
                changeType: change.type,
                docId: change.doc.id,
                timestamp: nowIso,
                fromCache: snapshot.metadata.fromCache,
              }));
              setLiveEvents((prev) => [...incomingEvents, ...prev].slice(0, 50));
            }
          } else if (!snapshot.metadata.fromCache) {
            initializedRef.current.add(colName);
          }

          recordSnapshotSync(colName, snapshot.metadata.fromCache);
        },
        (err) => {
          setLiveState('error');
          setError(err instanceof Error ? err.message : `Live sync error on ${colName}`);
          setLoading(false);
          handleFirestoreError(err, OperationType.LIST, colName);
        }
      );
      unsubs.push(unsub);
    };

    subscribeOrgCol<Lead>('leads', 150, setLeads);
    subscribeOrgCol<Contact>('contacts', 150, setContacts);
    subscribeOrgCol<Company>('companies', 150, setCompanies);
    subscribeOrgCol<Deal>('deals', 150, setDeals);
    subscribeOrgCol<Project>('projects', 150, setProjects);
    subscribeOrgCol<Task>('tasks', 150, setTasks);
    subscribeOrgCol<Activity>('activities', 150, setActivities);
    subscribeOrgCol<Meeting>('meetings', 150, setMeetings);
    subscribeOrgCol<Campaign>('campaigns', 100, setCampaigns);
    subscribeOrgCol<Ticket>('tickets', 150, setTickets);
    subscribeOrgCol<NotificationItem>('notifications', 80, setNotifications);
    subscribeOrgCol<AutomationRule>('automation_rules', 50, setAutomationRules);
    subscribeOrgCol<AutomationLog>('automation_logs', 80, setAutomationLogs);
    subscribeOrgCol<CommTemplate>('comm_templates', 50, setTemplates);

    // Org members subcollection live sync
    const membersPath = `organizations/${orgId}/members`;
    const membersUnsub = onSnapshot(
      query(collection(db, membersPath), limit(100)),
      { includeMetadataChanges: true },
      (snapshot) => {
        setMembers(
          snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrgMember, 'id'>) }))
        );
        recordSnapshotSync('members', snapshot.metadata.fromCache);
      },
      (err) => {
        setLiveState('error');
        handleFirestoreError(err, OperationType.LIST, membersPath);
      }
    );
    unsubs.push(membersUnsub);

    // Admin-only live invites listener
    if (isAdmin) {
      subscribeOrgCol<TeamInvite>('team_invites', 50, setInvites);
    } else {
      setInvites([]);
    }

    setActiveStreams(unsubs.length);

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, orgId, uid, isAdmin, streamNonce]);

  const refreshAll = useCallback(async () => {
    // Real-time listeners auto-sync; incrementing nonce reconnects streams on manual refresh
    setStreamNonce((n) => n + 1);
  }, []);

  const clearLiveEvents = useCallback(() => setLiveEvents([]), []);

  const addItem = useCallback(
    async <T extends Record<string, unknown>>(colName: string, prefix: string, data: T): Promise<string> => {
      if (!orgId || !uid) throw new Error('Workspace not ready');
      return createRecord(colName, prefix, orgId, uid, data);
    },
    [orgId, uid]
  );

  const patchItem = useCallback(async (colName: string, id: string, updates: Record<string, unknown>) => {
    await updateRecord(colName, id, updates);
  }, []);

  const removeItem = useCallback(async (colName: string, id: string) => {
    await deleteRecord(colName, id);
  }, []);

  const runAutomations = useCallback(
    async (trigger: string, contextLabel: string, refId?: string) => {
      if (!orgId || !uid || !account) return;
      const matching = automationRules.filter((r) => r.enabled && r.trigger === trigger);
      for (const rule of matching) {
        try {
          if (rule.actionType === 'create_task') {
            await createRecord('tasks', 'task', orgId, uid, {
              title: `Follow up: ${contextLabel}`.slice(0, 180),
              description: `Automated task triggered by "${rule.name}".`,
              dueDate: format(addDays(new Date(), 2), 'yyyy-MM-dd'),
              priority: 'High',
              status: 'Pending',
              assignedTo: uid,
              assignedName: account.displayName,
              relatedType: trigger.startsWith('lead') ? 'Lead' : trigger.startsWith('deal') ? 'Deal' : 'Ticket',
              relatedId: refId || '',
              relatedName: contextLabel.slice(0, 140),
            });
          } else if (rule.actionType === 'create_notification') {
            await createNotification(orgId, uid, {
              recipientId: 'all',
              eventType: trigger,
              title: rule.name,
              message: `${contextLabel} triggered this rule.`,
              relatedModule: trigger.startsWith('lead')
                ? 'leads'
                : trigger.startsWith('deal')
                ? 'deals'
                : trigger.startsWith('ticket')
                ? 'support'
                : 'tasks',
            });
          }
          await logAutomationEvent(
            orgId,
            uid,
            rule,
            trigger,
            'Success',
            `Executed "${rule.actionType}" for ${contextLabel}`
          );
        } catch (err) {
          await logAutomationEvent(
            orgId,
            uid,
            rule,
            trigger,
            'Error',
            err instanceof Error ? err.message : 'Execution failed'
          );
        }
      }
    },
    [orgId, uid, account, automationRules]
  );

  const loadDemoData = useCallback(async () => {
    if (!orgId || !uid || !account) return;
    await seedDemoDataset(orgId, uid, account.displayName);
    await refreshWorkspace();
  }, [orgId, uid, account, refreshWorkspace]);

  const removeDemoData = useCallback(async () => {
    if (!orgId) return 0;
    const count = await clearDemoRecords(orgId);
    await refreshWorkspace();
    return count;
  }, [orgId, refreshWorkspace]);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (!unread.length) return;
    await Promise.all(unread.map((n) => updateRecord('notifications', n.id, { read: true })));
  }, [notifications]);

  return (
    <CrmDataContext.Provider
      value={{
        loading,
        error,
        liveState,
        lastSyncedAt,
        liveEvents,
        activeStreams,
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
        notifications,
        automationRules,
        automationLogs,
        templates,
        members,
        invites,
        currency,
        refreshAll,
        clearLiveEvents,
        loadDemoData,
        removeDemoData,
        runAutomations,
        addItem,
        patchItem,
        removeItem,
        markAllNotificationsRead,
      }}
    >
      {children}
    </CrmDataContext.Provider>
  );
}

export function useCrmData() {
  const ctx = useContext(CrmDataContext);
  if (!ctx) throw new Error('useCrmData must be used inside CrmDataProvider');
  return ctx;
}
