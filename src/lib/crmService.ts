import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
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
  Meeting,
  NotificationItem,
  Organization,
  OrgMember,
  OrgSettings,
  Project,
  Task,
  TeamInvite,
  Ticket,
  UserAccount,
  UserPrivateInfo,
} from '../types/crm';
import { buildDemoBundle } from './demoData';
import { generateSafeId, truncate } from './utils';

function cleanPayload<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      out[k] = v;
    }
  });
  return out;
}

export async function listOrgCollection<T extends { id: string }>(
  colName: string,
  orgId: string,
  maxItems = 150
): Promise<T[]> {
  try {
    const q = query(
      collection(db, colName),
      where('organizationId', '==', orgId),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function listOrgMembers(orgId: string): Promise<OrgMember[]> {
  const path = `organizations/${orgId}/members`;
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrgMember, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserWorkspace(uid: string): Promise<{
  account: UserAccount | null;
  privateInfo: UserPrivateInfo | null;
  organization: Organization | null;
  settings: OrgSettings | null;
}> {
  let account: UserAccount | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      account = snap.data() as UserAccount;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  if (!account) {
    return { account: null, privateInfo: null, organization: null, settings: null };
  }

  let privateInfo: UserPrivateInfo | null = null;
  try {
    const pSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (pSnap.exists()) {
      privateInfo = pSnap.data() as UserPrivateInfo;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/info`);
  }

  let organization: Organization | null = null;
  try {
    const oSnap = await getDoc(doc(db, 'organizations', account.organizationId));
    if (oSnap.exists()) {
      organization = { id: oSnap.id, ...(oSnap.data() as Omit<Organization, 'id'>) };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `organizations/${account.organizationId}`);
  }

  let settings: OrgSettings | null = null;
  try {
    const sSnap = await getDoc(doc(db, 'settings', account.organizationId));
    if (sSnap.exists()) {
      settings = sSnap.data() as OrgSettings;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `settings/${account.organizationId}`);
  }

  return { account, privateInfo, organization, settings };
}

export async function bootstrapWorkspace(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  orgName?: string;
}): Promise<{
  account: UserAccount;
  privateInfo: UserPrivateInfo;
  organization: Organization;
  settings: OrgSettings;
}> {
  const orgId = `org_${params.uid}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  const safeDisplay = truncate(params.displayName || params.email.split('@')[0] || 'Workspace Owner', 100);
  const safeOrg = truncate(params.orgName || `${safeDisplay.split(' ')[0]}'s Workspace`, 120);
  const safePhoto = truncate(params.photoURL || '', 500);
  const batch = writeBatch(db);

  batch.set(doc(db, 'organizations', orgId), {
    name: safeOrg,
    ownerId: params.uid,
    industry: 'B2B Services',
    website: '',
    phone: '',
    address: '',
    currency: 'USD',
    demoSeeded: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'organizations', orgId, 'members', params.uid), {
    uid: params.uid,
    organizationId: orgId,
    displayName: safeDisplay,
    role: 'super_admin',
    title: 'Workspace Owner',
    photoURL: safePhoto,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', params.uid), {
    uid: params.uid,
    organizationId: orgId,
    displayName: safeDisplay,
    role: 'super_admin',
    title: 'Workspace Owner',
    photoURL: safePhoto,
    theme: 'light',
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', params.uid, 'private', 'info'), {
    uid: params.uid,
    email: truncate(params.email, 200),
    phone: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    notificationsEnabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'settings', orgId), {
    organizationId: orgId,
    companyName: safeOrg,
    currency: 'USD',
    fiscalYearStart: 'January',
    defaultLeadOwnerName: safeDisplay,
    notifyOnNewLead: true,
    notifyOnDealWon: true,
    notifyOnOverdueTask: true,
    notifyOnTicketAssigned: true,
    emailProviderConnected: false,
    updatedBy: params.uid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bootstrap/${orgId}`);
  }

  return {
    organization: { id: orgId, name: safeOrg, ownerId: params.uid, currency: 'USD', demoSeeded: false },
    account: {
      uid: params.uid,
      organizationId: orgId,
      displayName: safeDisplay,
      role: 'super_admin',
      title: 'Workspace Owner',
      photoURL: safePhoto,
      theme: 'light',
      active: true,
    },
    privateInfo: {
      uid: params.uid,
      email: params.email,
      phone: '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      notificationsEnabled: true,
    },
    settings: {
      organizationId: orgId,
      companyName: safeOrg,
      currency: 'USD',
      fiscalYearStart: 'January',
      defaultLeadOwnerName: safeDisplay,
      notifyOnNewLead: true,
      notifyOnDealWon: true,
      notifyOnOverdueTask: true,
      notifyOnTicketAssigned: true,
      emailProviderConnected: false,
    },
  };
}

export async function createRecord<T extends Record<string, unknown>>(
  colName: string,
  prefix: string,
  orgId: string,
  uid: string,
  data: T,
  explicitId?: string
): Promise<string> {
  const id = explicitId || generateSafeId(prefix);
  const path = `${colName}/${id}`;
  const payload = cleanPayload({
    ...data,
    organizationId: orgId,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, colName, id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecord(
  colName: string,
  id: string,
  updates: Record<string, unknown>
): Promise<void> {
  const path = `${colName}/${id}`;
  const payload = cleanPayload({
    ...updates,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, colName, id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecord(colName: string, id: string): Promise<void> {
  const path = `${colName}/${id}`;
  try {
    await deleteDoc(doc(db, colName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateOrgDoc(orgId: string, updates: Partial<Organization>): Promise<void> {
  const payload = cleanPayload({
    name: updates.name !== undefined ? truncate(updates.name, 120) : undefined,
    industry: updates.industry !== undefined ? truncate(updates.industry, 80) : undefined,
    website: updates.website !== undefined ? truncate(updates.website, 200) : undefined,
    phone: updates.phone !== undefined ? truncate(updates.phone, 40) : undefined,
    address: updates.address !== undefined ? truncate(updates.address, 240) : undefined,
    currency: updates.currency !== undefined ? truncate(updates.currency, 10) : undefined,
    demoSeeded: updates.demoSeeded,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'organizations', orgId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `organizations/${orgId}`);
  }
}

export async function updateSettingsDoc(
  orgId: string,
  uid: string,
  updates: Partial<OrgSettings>
): Promise<void> {
  const payload = cleanPayload({
    companyName: updates.companyName !== undefined ? truncate(updates.companyName, 120) : undefined,
    currency: updates.currency !== undefined ? truncate(updates.currency, 10) : undefined,
    fiscalYearStart: updates.fiscalYearStart !== undefined ? truncate(updates.fiscalYearStart, 20) : undefined,
    defaultLeadOwnerName:
      updates.defaultLeadOwnerName !== undefined ? truncate(updates.defaultLeadOwnerName, 100) : undefined,
    notifyOnNewLead: updates.notifyOnNewLead,
    notifyOnDealWon: updates.notifyOnDealWon,
    notifyOnOverdueTask: updates.notifyOnOverdueTask,
    notifyOnTicketAssigned: updates.notifyOnTicketAssigned,
    emailProviderConnected: updates.emailProviderConnected,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'settings', orgId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `settings/${orgId}`);
  }
}

export async function updateUserProfile(
  uid: string,
  orgId: string,
  accountUpdates: { displayName?: string; title?: string; photoURL?: string; theme?: 'light' | 'dark' },
  privateUpdates?: { phone?: string; timezone?: string; notificationsEnabled?: boolean }
): Promise<void> {
  const batch = writeBatch(db);
  const accClean = cleanPayload({
    displayName: accountUpdates.displayName !== undefined ? truncate(accountUpdates.displayName, 100) : undefined,
    title: accountUpdates.title !== undefined ? truncate(accountUpdates.title, 80) : undefined,
    photoURL: accountUpdates.photoURL !== undefined ? truncate(accountUpdates.photoURL, 500) : undefined,
    theme: accountUpdates.theme,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', uid), accClean);

  const memberClean = cleanPayload({
    displayName: accountUpdates.displayName !== undefined ? truncate(accountUpdates.displayName, 100) : undefined,
    title: accountUpdates.title !== undefined ? truncate(accountUpdates.title, 80) : undefined,
    photoURL: accountUpdates.photoURL !== undefined ? truncate(accountUpdates.photoURL, 500) : undefined,
    updatedAt: serverTimestamp(),
  });
  if (Object.keys(memberClean).length > 1) {
    batch.update(doc(db, 'organizations', orgId, 'members', uid), memberClean);
  }

  if (privateUpdates) {
    const privClean = cleanPayload({
      phone: privateUpdates.phone !== undefined ? truncate(privateUpdates.phone, 40) : undefined,
      timezone: privateUpdates.timezone !== undefined ? truncate(privateUpdates.timezone, 60) : undefined,
      notificationsEnabled: privateUpdates.notificationsEnabled,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'private', 'info'), privClean);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateMemberAdmin(
  orgId: string,
  memberId: string,
  updates: { role?: OrgMember['role']; active?: boolean; title?: string; displayName?: string }
): Promise<void> {
  const payload = cleanPayload({
    role: updates.role,
    active: updates.active,
    title: updates.title !== undefined ? truncate(updates.title, 80) : undefined,
    displayName: updates.displayName !== undefined ? truncate(updates.displayName, 100) : undefined,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'organizations', orgId, 'members', memberId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `organizations/${orgId}/members/${memberId}`);
  }
}

export async function createInvite(
  orgId: string,
  uid: string,
  invitedByName: string,
  email: string,
  role: TeamInvite['role']
): Promise<string> {
  const id = generateSafeId('inv');
  try {
    await setDoc(doc(db, 'team_invites', id), {
      organizationId: orgId,
      email: truncate(email.toLowerCase().trim(), 200),
      role,
      status: 'Pending',
      invitedBy: uid,
      invitedByName: truncate(invitedByName, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `team_invites/${id}`);
  }
}

export async function logAutomationEvent(
  orgId: string,
  uid: string,
  rule: AutomationRule | null,
  triggerEvent: string,
  status: AutomationLog['status'],
  message: string
): Promise<void> {
  const id = generateSafeId('alog');
  try {
    await setDoc(doc(db, 'automation_logs', id), {
      organizationId: orgId,
      ruleId: rule?.id || '',
      ruleName: truncate(rule?.name || triggerEvent, 140),
      triggerEvent: truncate(triggerEvent, 80),
      status,
      message: truncate(message, 500),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    if (rule?.id) {
      await updateDoc(doc(db, 'automation_rules', rule.id), {
        runCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `automation_logs/${id}`);
  }
}

export async function createNotification(
  orgId: string,
  uid: string,
  params: {
    recipientId?: string;
    eventType: string;
    title: string;
    message: string;
    relatedModule?: string;
  }
): Promise<string> {
  return createRecord<Omit<NotificationItem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt'>>(
    'notifications',
    'notif',
    orgId,
    uid,
    {
      recipientId: params.recipientId || 'all',
      eventType: truncate(params.eventType, 60),
      title: truncate(params.title, 140),
      message: truncate(params.message, 500),
      read: false,
      relatedModule: truncate(params.relatedModule || 'dashboard', 40),
    }
  );
}

export async function seedDemoDataset(
  orgId: string,
  uid: string,
  ownerName: string
): Promise<void> {
  const bundle = buildDemoBundle(orgId, uid, ownerName);
  const batch = writeBatch(db);

  const put = (colName: string, id: string, data: Record<string, unknown>) => {
    batch.set(
      doc(db, colName, id),
      cleanPayload({
        ...data,
        organizationId: orgId,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  };

  bundle.companies.forEach((c) => {
    const { id, ...rest } = c;
    put('companies', id, rest);
  });
  bundle.contacts.forEach((c) => {
    const { id, ...rest } = c;
    put('contacts', id, rest);
  });
  bundle.campaigns.forEach((c) => {
    const { id, ...rest } = c;
    put('campaigns', id, rest);
  });
  bundle.leads.forEach((l) => {
    const { id, ...rest } = l;
    put('leads', id, rest);
  });
  bundle.deals.forEach((d) => {
    const { id, ...rest } = d;
    put('deals', id, rest);
  });
  bundle.projects.forEach((p) => {
    const { id, ...rest } = p;
    put('projects', id, rest);
  });
  bundle.tasks.forEach((t) => {
    const { id, ...rest } = t;
    put('tasks', id, rest);
  });
  bundle.meetings.forEach((m) => {
    const { id, ...rest } = m;
    put('meetings', id, rest);
  });
  bundle.activities.forEach((a) => {
    const { id, ...rest } = a;
    put('activities', id, rest);
  });
  bundle.tickets.forEach((t) => {
    const { id, ...rest } = t;
    put('tickets', id, rest);
  });
  bundle.templates.forEach((t) => {
    const { id, ...rest } = t;
    put('comm_templates', id, rest);
  });
  bundle.rules.forEach((r) => {
    const { id, ...rest } = r;
    put('automation_rules', id, rest);
  });

  put('notifications', generateSafeId('notif'), {
    recipientId: 'all',
    eventType: 'deal.won',
    title: 'Demo workspace data loaded',
    message: 'Sample records are labeled Demo and can be cleared anytime from Settings.',
    read: false,
    relatedModule: 'dashboard',
  });

  batch.update(doc(db, 'organizations', orgId), {
    demoSeeded: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `seedDemoDataset/${orgId}`);
  }
}

export async function clearDemoRecords(orgId: string): Promise<number> {
  const cols = [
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
  ];
  let removed = 0;
  for (const colName of cols) {
    try {
      const q = query(
        collection(db, colName),
        where('organizationId', '==', orgId),
        where('isDemo', '==', true),
        limit(100)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        removed += snap.size;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colName);
    }
  }
  await updateOrgDoc(orgId, { demoSeeded: false });
  return removed;
}

export async function loadAllCrmData(orgId: string, isAdmin: boolean) {
  const [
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
  ] = await Promise.all([
    listOrgCollection<Lead>('leads', orgId),
    listOrgCollection<Contact>('contacts', orgId),
    listOrgCollection<Company>('companies', orgId),
    listOrgCollection<Deal>('deals', orgId),
    listOrgCollection<Project>('projects', orgId),
    listOrgCollection<Task>('tasks', orgId),
    listOrgCollection<Activity>('activities', orgId),
    listOrgCollection<Meeting>('meetings', orgId),
    listOrgCollection<Campaign>('campaigns', orgId),
    listOrgCollection<Ticket>('tickets', orgId),
    listOrgCollection<NotificationItem>('notifications', orgId, 80),
    listOrgCollection<AutomationRule>('automation_rules', orgId, 50),
    listOrgCollection<AutomationLog>('automation_logs', orgId, 80),
    listOrgCollection<CommTemplate>('comm_templates', orgId, 50),
    listOrgMembers(orgId),
    isAdmin ? listOrgCollection<TeamInvite>('team_invites', orgId, 50) : Promise.resolve([] as TeamInvite[]),
  ]);

  return {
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
  };
}
