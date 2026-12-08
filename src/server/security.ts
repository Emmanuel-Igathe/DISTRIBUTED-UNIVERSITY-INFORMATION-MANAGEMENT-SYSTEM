import crypto from 'crypto';
import type { PublicUser, UserAccount, RoleDefinition } from '../shared/types.ts';

// Ephemeral fallback secret for signing session tokens in memory if SESSION_SECRET is unset
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export interface SessionTokenPayload {
  sub: string;
  email: string;
  role: UserAccount['role'];
  campusId: string;
  exp: number;
}

export function signSessionToken(user: UserAccount, ttlHours = 12): string {
  const payload: SessionTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    campusId: user.campusId,
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function sanitizeText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function sha256Hex(content: string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export const ROLE_DEFINITIONS: Record<UserAccount['role'], RoleDefinition> = {
  student: {
    id: 'student',
    name: 'Student',
    description: 'Access own personal profile, registered courses, published examination results, and campus announcements.',
    permissions: [
      'student:read_own',
      'student:update_own_contact',
      'courses:read',
      'registrations:create_own',
      'results:read_own_published',
      'announcements:read',
    ],
  },
  lecturer: {
    id: 'lecturer',
    name: 'Lecturer',
    description: 'Access assigned courses, enrolled student rosters, and enter or update draft examination marks.',
    permissions: [
      'courses:read',
      'students:read_enrolled',
      'examinations:read',
      'results:read_course',
      'results:enter_draft',
      'announcements:read',
    ],
  },
  university_admin: {
    id: 'university_admin',
    name: 'University Administrator',
    description: 'Manage student records, courses, lecturers, examinations, result publication, and public website content.',
    permissions: [
      'students:read',
      'students:write',
      'courses:read',
      'courses:write',
      'lecturers:read',
      'lecturers:write',
      'registrations:manage',
      'examinations:manage',
      'results:read',
      'results:approve_publish',
      'announcements:manage',
      'content:manage',
      'reports:read',
    ],
  },
  system_admin: {
    id: 'system_admin',
    name: 'System Administrator',
    description: 'Full infrastructure governance across all campuses, replicas, synchronization queues, concurrency conflicts, backups, RBAC users, and performance telemetry.',
    permissions: [
      'students:read',
      'students:write',
      'courses:read',
      'courses:write',
      'lecturers:read',
      'lecturers:write',
      'registrations:manage',
      'examinations:manage',
      'results:read',
      'results:approve_publish',
      'announcements:manage',
      'content:manage',
      'reports:read',
      'distributed:manage',
      'distributed:simulate_failure',
      'distributed:recover',
      'users:manage',
      'roles:manage',
      'audit:read',
      'backups:manage',
      'performance:read',
      'settings:manage',
    ],
  },
};

export function toPublicUser(user: UserAccount): PublicUser {
  return {
    id: user.id,
    uid: user.uid,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    campusId: user.campusId,
    linkedEntityId: user.linkedEntityId,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    permissions: ROLE_DEFINITIONS[user.role]?.permissions ?? [],
  };
}
