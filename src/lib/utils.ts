import { format, isPast, isToday, parseISO } from 'date-fns';
import { Timestamp } from 'firebase/firestore';
import type { Lead, UserRole } from '../types/crm';

export function formatCurrency(value: number | undefined, currency = 'USD'): string {
  const num = Number.isFinite(value) ? Number(value) : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: num >= 1000 ? 0 : 2,
    }).format(num);
  } catch {
    return `$${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  }
}

export function formatCompactCurrency(value: number | undefined, currency = 'USD'): string {
  const num = Number.isFinite(value) ? Number(value) : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(num);
  } catch {
    return `$${num.toLocaleString()}`;
  }
}

export function toDateObj(value: Timestamp | string | Date | undefined | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value === 'string') {
    const parsed = parseISO(value);
    if (!isNaN(parsed.getTime())) return parsed;
    const fallback = new Date(value);
    return isNaN(fallback.getTime()) ? null : fallback;
  }
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate();
  }
  return null;
}

export function formatDate(value: Timestamp | string | Date | undefined | null, fmt = 'MMM d, yyyy'): string {
  const d = toDateObj(value);
  if (!d) return '—';
  return format(d, fmt);
}

export function isOverdueDate(dateStr?: string, status?: string): boolean {
  if (!dateStr || status === 'Completed' || status === 'Cancelled') return false;
  const d = toDateObj(dateStr);
  if (!d) return false;
  return isPast(d) && !isToday(d);
}

export function calculateLeadScore(lead: Partial<Lead>): number {
  let score = 20;
  if (lead.email) score += 15;
  if (lead.phone) score += 10;
  if (lead.company) score += 10;
  if (lead.jobTitle) {
    const t = lead.jobTitle.toLowerCase();
    if (/(vp|chief|ceo|cto|cfo|director|head|founder|owner)/.test(t)) score += 15;
    else score += 5;
  }
  const val = Number(lead.estimatedValue || 0);
  if (val >= 50000) score += 15;
  else if (val >= 15000) score += 10;
  else if (val > 0) score += 5;

  if (lead.status === 'Qualified' || lead.status === 'Converted') score += 15;
  else if (lead.status === 'Contacted') score += 8;
  else if (lead.status === 'Unqualified') score -= 25;

  if (lead.priority === 'Urgent' || lead.priority === 'High') score += 8;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function truncate(str: string | undefined, max: number): string {
  if (!str) return '';
  return str.length > max ? str.slice(0, max) : str;
}

export function canWriteCRM(role: UserRole | undefined): boolean {
  if (!role) return false;
  return role !== 'viewer';
}

export function isAdminRole(role: UserRole | undefined): boolean {
  if (!role) return false;
  return role === 'super_admin' || role === 'admin';
}

export function canManageDeals(role: UserRole | undefined): boolean {
  if (!role) return false;
  return ['super_admin', 'admin', 'sales_manager', 'sales_executive'].includes(role);
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (!rows.length) return;
  const headers = Array.from(
    rows.reduce<Set<string>>((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set())
  );
  const escape = (val: unknown): string => {
    const raw = val === null || val === undefined ? '' : Array.isArray(val) ? val.join('; ') : String(val);
    const cleaned = raw.replace(/"/g, '""');
    return /[",\n\r]/.test(cleaned) ? `"${cleaned}"` : cleaned;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseCsvText(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = splitRow(lines[0]).map((h) => h.replace(/^"|"$/g, '').trim());
  return lines.slice(1).map((line) => {
    const vals = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (vals[idx] || '').replace(/^"|"$/g, '').trim();
    });
    return obj;
  });
}

export function getInitials(name?: string): string {
  if (!name) return 'U';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');
}

export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}
