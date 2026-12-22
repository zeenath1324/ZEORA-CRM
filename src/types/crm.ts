import { Timestamp } from 'firebase/firestore';

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'sales_manager'
  | 'sales_executive'
  | 'support_agent'
  | 'viewer';

export type LeadStatus = 'New' | 'Contacted' | 'Qualified' | 'Unqualified' | 'Converted';
export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Urgent';
export type ContactStatus = 'Active' | 'Prospect' | 'Customer' | 'Inactive';
export type DealStage =
  | 'Qualification'
  | 'Discovery'
  | 'Proposal'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost';
export type DealStatus = 'Open' | 'Won' | 'Lost';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Overdue';
export type ActivityType = 'Call' | 'Meeting' | 'Email' | 'Follow-up' | 'Note' | 'Other';
export type MeetingKind = 'Meeting' | 'Call' | 'Reminder' | 'Demo';
export type MeetingStatus = 'Scheduled' | 'Completed' | 'Cancelled';
export type CampaignStatus = 'Draft' | 'Active' | 'Paused' | 'Completed';
export type TicketStatus = 'Open' | 'In Progress' | 'Waiting' | 'Resolved' | 'Closed';
export type ProjectStatus = 'Planning' | 'Active' | 'On Hold' | 'Completed' | 'Cancelled';
export type LiveConnectionState = 'connecting' | 'live' | 'cached' | 'error';

export interface LiveEvent {
  id: string;
  collection: string;
  label: string;
  changeType: 'added' | 'modified' | 'removed';
  docId: string;
  timestamp: string;
  fromCache: boolean;
}

export type PageRoute =
  | 'dashboard'
  | 'live'
  | 'leads'
  | 'contacts'
  | 'companies'
  | 'deals'
  | 'pipeline'
  | 'projects'
  | 'tasks'
  | 'calendar'
  | 'activities'
  | 'communications'
  | 'campaigns'
  | 'support'
  | 'reports'
  | 'team'
  | 'automation'
  | 'settings'
  | 'profile';

export interface Organization {
  id: string;
  name: string;
  ownerId: string;
  industry?: string;
  website?: string;
  phone?: string;
  address?: string;
  currency: string;
  demoSeeded?: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface OrgMember {
  id: string;
  uid: string;
  organizationId: string;
  displayName: string;
  role: UserRole;
  title?: string;
  photoURL?: string;
  active: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface UserAccount {
  uid: string;
  organizationId: string;
  displayName: string;
  role: UserRole;
  title?: string;
  photoURL?: string;
  theme?: 'light' | 'dark';
  active: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  timezone?: string;
  notificationsEnabled?: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Lead {
  id: string;
  organizationId: string;
  leadCode?: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  source?: string;
  campaignId?: string;
  status: LeadStatus;
  priority: PriorityLevel;
  score?: number;
  assignedTo?: string;
  assignedName?: string;
  estimatedValue: number;
  lastContactedAt?: string;
  followUpDate?: string;
  notes?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Contact {
  id: string;
  organizationId: string;
  fullName: string;
  email?: string;
  phone?: string;
  companyId?: string;
  companyName?: string;
  designation?: string;
  address?: string;
  website?: string;
  linkedin?: string;
  tags?: string[];
  assignedTo?: string;
  assignedName?: string;
  status: ContactStatus;
  followUpDate?: string;
  notes?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Company {
  id: string;
  organizationId: string;
  name: string;
  industry?: string;
  employeeSize?: string;
  website?: string;
  annualRevenue?: number;
  phone?: string;
  address?: string;
  ownerId?: string;
  ownerName?: string;
  notes?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Deal {
  id: string;
  organizationId: string;
  title: string;
  value: number;
  stage: DealStage;
  probability: number;
  priority?: PriorityLevel;
  status: DealStatus;
  expectedCloseDate?: string;
  contactId?: string;
  contactName?: string;
  companyId?: string;
  companyName?: string;
  ownerId?: string;
  ownerName?: string;
  source?: string;
  notes?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Task {
  id: string;
  organizationId: string;
  title: string;
  description?: string;
  dueDate?: string;
  priority: PriorityLevel;
  status: TaskStatus;
  assignedTo?: string;
  assignedName?: string;
  relatedType?: string;
  relatedId?: string;
  relatedName?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Activity {
  id: string;
  organizationId: string;
  type: ActivityType;
  subject: string;
  details?: string;
  relatedType?: string;
  relatedId?: string;
  relatedName?: string;
  outcome?: string;
  occurredAt?: string;
  performedBy?: string;
  performedByName?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Meeting {
  id: string;
  organizationId: string;
  title: string;
  kind: MeetingKind;
  date: string;
  startTime: string;
  endTime?: string;
  location?: string;
  participants?: string[];
  relatedType?: string;
  relatedId?: string;
  relatedName?: string;
  status: MeetingStatus;
  notes?: string;
  ownerId?: string;
  ownerName?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Campaign {
  id: string;
  organizationId: string;
  name: string;
  type: string;
  source?: string;
  startDate?: string;
  endDate?: string;
  budget: number;
  spend?: number;
  status: CampaignStatus;
  notes?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Ticket {
  id: string;
  organizationId: string;
  ticketCode?: string;
  subject: string;
  description?: string;
  category?: string;
  priority: PriorityLevel;
  status: TicketStatus;
  contactId?: string;
  contactName?: string;
  assignedTo?: string;
  assignedName?: string;
  resolutionNotes?: string;
  internalComments?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface NotificationItem {
  id: string;
  organizationId: string;
  recipientId: string;
  eventType?: string;
  title: string;
  message?: string;
  read: boolean;
  relatedModule?: string;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Project {
  id: string;
  organizationId: string;
  projectCode?: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  progress: number;
  budget?: number;
  spent?: number;
  startDate?: string;
  dueDate?: string;
  companyId?: string;
  companyName?: string;
  dealId?: string;
  dealTitle?: string;
  ownerId?: string;
  ownerName?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface AutomationRule {
  id: string;
  organizationId: string;
  name: string;
  trigger: string;
  conditionField?: string;
  conditionValue?: string;
  actionType: string;
  actionSummary?: string;
  enabled: boolean;
  runCount?: number;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface AutomationLog {
  id: string;
  organizationId: string;
  ruleId?: string;
  ruleName: string;
  triggerEvent: string;
  status: 'Success' | 'Skipped' | 'Error';
  message?: string;
  createdBy: string;
  createdAt?: Timestamp | string;
}

export interface OrgSettings {
  organizationId: string;
  companyName?: string;
  currency: string;
  fiscalYearStart?: string;
  defaultLeadOwnerName?: string;
  notifyOnNewLead?: boolean;
  notifyOnDealWon?: boolean;
  notifyOnOverdueTask?: boolean;
  notifyOnTicketAssigned?: boolean;
  emailProviderConnected?: boolean;
  updatedAt?: Timestamp | string;
  updatedBy?: string;
}

export interface CommTemplate {
  id: string;
  organizationId: string;
  name: string;
  channel: 'Email' | 'Call Script' | 'Follow-up';
  subject?: string;
  body: string;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface TeamInvite {
  id: string;
  organizationId: string;
  email: string;
  role: Exclude<UserRole, 'super_admin'>;
  status: 'Pending' | 'Accepted' | 'Revoked';
  invitedBy: string;
  invitedByName?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export const DEAL_STAGES: DealStage[] = [
  'Qualification',
  'Discovery',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];

export const STAGE_PROBABILITY: Record<DealStage, number> = {
  Qualification: 20,
  Discovery: 35,
  Proposal: 55,
  Negotiation: 75,
  'Closed Won': 100,
  'Closed Lost': 0,
};

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  sales_manager: 'Sales Manager',
  sales_executive: 'Sales Executive',
  support_agent: 'Support Agent',
  viewer: 'Viewer',
};

export const LEAD_SOURCES = [
  'Website',
  'LinkedIn',
  'Referral',
  'Inbound Email',
  'Webinar',
  'Outbound',
  'Trade Show',
  'Partner',
];

export const TEAM_AVATARS = [
  '/src/assets/images/avatar_exec_1_1797872392566.jpg',
  '/src/assets/images/avatar_exec_2_1797872393773.jpg',
  '/src/assets/images/avatar_exec_3_1797872393955.jpg',
];
