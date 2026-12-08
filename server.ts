import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { engine } from './src/server/distributedEngine.ts';
import {
  ROLE_DEFINITIONS,
  hashPassword,
  sanitizeText,
  signSessionToken,
  toPublicUser,
  verifyPassword,
  verifySessionToken,
} from './src/server/security.ts';
import type {
  Campus,
  CourseRecord,
  CourseRegistration,
  Examination,
  ExaminationResult,
  LecturerRecord,
  NewsArticle,
  Programme,
  PublicUser,
  StudentRecord,
  Testimonial,
  UniversityEvent,
  UserAccount,
  UserRole,
} from './src/shared/types.ts';

interface AuthedRequest extends Request {
  authUser?: PublicUser;
}

const PORT = 3000;

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
  const account = engine.users.find((u) => u.id === payload.sub);
  if (!account || !account.isActive) {
    return res.status(403).json({ error: 'Account is inactive or unavailable.' });
  }
  req.authUser = toPublicUser(account);
  next();
}

function requireRoles(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.authUser.role)) {
      engine.addAudit({
        actorId: req.authUser.id,
        actorEmail: req.authUser.email,
        actorRole: req.authUser.role,
        campusId: req.authUser.campusId,
        action: 'UNAUTHORIZED_ACCESS_ATTEMPT',
        resourceType: 'api_endpoint',
        resourceId: req.originalUrl,
        outcome: 'DENIED',
        details: `Role "${req.authUser.role}" attempted to access "${req.method} ${req.originalUrl}" requiring [${roles.join(', ')}].`,
      });
      return res.status(403).json({ error: 'Forbidden: You do not have permission to perform this action.' });
    }
    next();
  };
}

// Simple per-IP rate limiting for auth routes
const authRateMap = new Map<string, { count: number; resetAt: number }>();
function rateLimitAuth(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const entry = authRateMap.get(ip);
  if (!entry || entry.resetAt < now) {
    authRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  entry.count += 1;
  if (entry.count > 30) {
    return res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute.' });
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers (compatible with AI Studio iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Measure API response times across operations
  app.use('/api', (req, res, next) => {
    const start = performance.now();
    res.on('finish', () => {
      const elapsed = performance.now() - start;
      const campusId = (req.headers['x-campus-id'] as string) || 'campus-a';
      let op: 'login' | 'search_student' | 'retrieve_results' | 'update_student' | 'retrieve_courses' | 'sync_operation' | null = null;
      if (req.path.startsWith('/auth/login')) op = 'login';
      else if (req.path.startsWith('/students') && req.method === 'GET') op = 'search_student';
      else if (req.path.startsWith('/students') && req.method === 'PUT') op = 'update_student';
      else if (req.path.startsWith('/results') && req.method === 'GET') op = 'retrieve_results';
      else if (req.path.startsWith('/courses') && req.method === 'GET') op = 'retrieve_courses';
      else if (req.path.startsWith('/distributed')) op = 'sync_operation';

      if (op) {
        engine.recordPerformance(op, campusId, elapsed, res.statusCode < 400);
      } else if (res.statusCode < 400) {
        engine.processedRequestsCount += 1;
      }
    });
    next();
  });

  // ---------------------------------------------------------------------------
  // PUBLIC ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      onlineCampuses: engine.campusServers.filter((s) => s.serverStatus === 'ONLINE').length,
    });
  });

  app.get('/api/public/bootstrap', (_req, res) => {
    res.json({
      universitySettings: engine.universitySettings,
      campuses: engine.campuses,
      campusServers: engine.campusServers.map((s) => ({
        campusId: s.campusId,
        campusName: s.campusName,
        serverStatus: s.serverStatus,
        databaseStatus: s.databaseStatus,
      })),
      departments: engine.departments,
      programmes: engine.programmes,
      news: engine.news.filter((n) => n.isPublished),
      events: engine.events,
      testimonials: engine.testimonials,
    });
  });

  app.post('/api/public/apply', (req, res) => {
    const applicantName = sanitizeText(req.body?.applicantName, 120);
    const email = sanitizeText(req.body?.email, 160);
    const phone = sanitizeText(req.body?.phone, 40);
    const programmeId = sanitizeText(req.body?.programmeId, 64);
    const preferredCampusId = sanitizeText(req.body?.preferredCampusId, 64) || 'campus-a';
    const highSchoolOrPriorDegree = sanitizeText(req.body?.highSchoolOrPriorDegree, 180);
    const statement = sanitizeText(req.body?.statement, 1000);

    if (!applicantName || !email || !email.includes('@') || !programmeId) {
      return res.status(400).json({ error: 'Please complete your name, valid email, and preferred programme.' });
    }

    const appRecord = {
      id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      applicantName,
      email,
      phone,
      programmeId,
      preferredCampusId,
      highSchoolOrPriorDegree,
      statement,
      status: 'Submitted' as const,
      submittedAt: new Date().toISOString(),
    };
    engine.applications.unshift(appRecord);
    engine.addNotification({
      userId: 'all',
      title: 'New Admission Application',
      message: `${applicantName} applied for programme ${programmeId} at ${preferredCampusId}.`,
      category: 'academic',
    });
    res.status(201).json({ application: appRecord });
  });

  app.post('/api/public/events/:id/rsvp', (req, res) => {
    const evt = engine.events.find((e) => e.id === req.params.id);
    if (!evt) return res.status(404).json({ error: 'Event not found.' });
    evt.registrationsCount += 1;
    res.json({ event: evt });
  });

  // ---------------------------------------------------------------------------
  // AUTHENTICATION ROUTES
  // ---------------------------------------------------------------------------
  app.post('/api/auth/login', rateLimitAuth, (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const ip = req.ip || '127.0.0.1';

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username/email and password are required.' });
    }

    const user = engine.users.find(
      (u) => u.email.toLowerCase() === identifier || u.username.toLowerCase() === identifier,
    );

    if (!user) {
      engine.loginHistory.unshift({
        id: `log-${Date.now()}`,
        email: identifier,
        role: 'unknown',
        campusId: 'campus-a',
        outcome: 'FAILED_INVALID_CREDENTIALS',
        ipAddress: ip,
        timestamp: new Date().toISOString(),
      });
      return res.status(401).json({ error: 'Invalid credentials. Please verify your email and password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account has been deactivated by System Administration.' });
    }

    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      engine.loginHistory.unshift({
        id: `log-${Date.now()}`,
        email: user.email,
        role: user.role,
        campusId: user.campusId,
        outcome: 'FAILED_LOCKED',
        ipAddress: ip,
        timestamp: new Date().toISOString(),
      });
      return res.status(423).json({ error: 'Account temporarily locked due to repeated failed login attempts.' });
    }

    const valid = user.passwordHash ? verifyPassword(password, user.passwordHash) : false;
    if (!valid) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= engine.systemSettings.maxFailedLoginAttempts) {
        user.lockedUntil = new Date(
          Date.now() + engine.systemSettings.lockoutDurationMinutes * 60_000,
        ).toISOString();
      }
      engine.loginHistory.unshift({
        id: `log-${Date.now()}`,
        email: user.email,
        role: user.role,
        campusId: user.campusId,
        outcome: 'FAILED_INVALID_CREDENTIALS',
        ipAddress: ip,
        timestamp: new Date().toISOString(),
      });
      engine.addAudit({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        campusId: user.campusId,
        action: 'FAILED_LOGIN',
        resourceType: 'auth_session',
        resourceId: user.id,
        outcome: 'DENIED',
        details: `Failed password verification (attempt ${user.failedLoginAttempts}).`,
      });
      return res.status(401).json({ error: 'Invalid credentials. Please verify your email and password.' });
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date().toISOString();

    const token = signSessionToken(user);
    engine.loginHistory.unshift({
      id: `log-${Date.now()}`,
      email: user.email,
      role: user.role,
      campusId: user.campusId,
      outcome: 'SUCCESS',
      ipAddress: ip,
      timestamp: user.lastLoginAt,
    });
    engine.addAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      campusId: user.campusId,
      action: 'LOGIN_SUCCESS',
      resourceType: 'auth_session',
      resourceId: user.id,
      outcome: 'SUCCESS',
      details: `Authenticated ${user.role} session at ${user.campusId}.`,
    });

    res.json({ token, user: toPublicUser(user) });
  });

  // Verify Google Sign-In Firebase ID token using Identity Toolkit lookup (no IAM required)
  app.post('/api/auth/firebase-exchange', rateLimitAuth, async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    if (!idToken) {
      return res.status(400).json({ error: 'Missing Firebase ID token.' });
    }

    try {
      const verifyResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        },
      );
      if (!verifyResp.ok) {
        return res.status(401).json({ error: 'Invalid Firebase authentication token.' });
      }
      const data = (await verifyResp.json()) as {
        users?: Array<{ localId: string; email?: string; displayName?: string; emailVerified?: boolean }>;
      };
      const fbUser = data.users?.[0];
      if (!fbUser || !fbUser.email || !fbUser.emailVerified) {
        return res.status(401).json({ error: 'Verified email required for institutional access.' });
      }

      const emailLower = fbUser.email.toLowerCase();
      let account = engine.users.find((u) => u.email.toLowerCase() === emailLower || u.uid === fbUser.localId);
      const now = new Date().toISOString();

      if (!account) {
        const isOwner = emailLower === 'margaretnduta@students.tukenya.ac.ke';
        account = {
          id: `usr-fb-${fbUser.localId.slice(0, 10)}`,
          uid: fbUser.localId,
          username: emailLower.split('@')[0],
          email: emailLower,
          displayName: fbUser.displayName || emailLower.split('@')[0],
          role: isOwner ? 'system_admin' : 'student',
          campusId: 'campus-a',
          isActive: true,
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: now,
          createdAt: now,
          updatedAt: now,
        };
        engine.users.push(account);
      } else {
        account.uid = fbUser.localId;
        account.lastLoginAt = now;
      }

      if (!account.isActive) {
        return res.status(403).json({ error: 'Account has been deactivated.' });
      }

      const token = signSessionToken(account);
      engine.loginHistory.unshift({
        id: `log-${Date.now()}`,
        email: account.email,
        role: account.role,
        campusId: account.campusId,
        outcome: 'GOOGLE_SSO',
        ipAddress: req.ip || '127.0.0.1',
        timestamp: now,
      });
      res.json({ token, user: toPublicUser(account) });
    } catch (err) {
      console.error('Firebase exchange error:', err);
      res.status(500).json({ error: 'Failed to verify Google Sign-In session.' });
    }
  });

  app.post('/api/auth/reset-password', rateLimitAuth, (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';

    if (!email || newPassword.length < 8) {
      return res.status(400).json({ error: 'Valid email and new password (min 8 chars) required.' });
    }

    const user = engine.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (user.passwordHash && !verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    user.passwordHash = hashPassword(newPassword);
    user.updatedAt = new Date().toISOString();
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    res.json({ message: 'Password updated securely.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    engine.addAudit({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      campusId: req.authUser!.campusId,
      action: 'LOGOUT',
      resourceType: 'auth_session',
      resourceId: req.authUser!.id,
      outcome: 'SUCCESS',
      details: 'User logged out.',
    });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // STUDENT MANAGEMENT & SELF-SERVICE ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/students', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const requestedCampus = sanitizeText(req.query.campusId, 64) || user.campusId;
    const resolution = engine.resolveReadNode(requestedCampus);

    // Read from effective campus replica (demonstrating failover redirection!)
    let list = Object.values(resolution.replica.students);

    if (user.role === 'student') {
      list = list.filter((s) => s.studentId === user.linkedEntityId || s.ownerUid === user.id || s.email.toLowerCase() === user.email.toLowerCase());
    } else if (user.role === 'lecturer') {
      const lecturerCourses = engine.courses.filter((c) => c.lecturerId === user.linkedEntityId);
      const courseCodes = new Set(lecturerCourses.map((c) => c.courseCode));
      const enrolledStudentIds = new Set(
        engine.registrations.filter((r) => courseCodes.has(r.courseCode)).map((r) => r.studentId),
      );
      list = list.filter((s) => enrolledStudentIds.has(s.studentId));
    }

    const search = sanitizeText(req.query.search, 120).toLowerCase();
    const filterCampus = sanitizeText(req.query.filterCampus, 64);
    const filterProgramme = sanitizeText(req.query.programmeId, 64);

    if (search) {
      list = list.filter(
        (s) =>
          s.studentId.toLowerCase().includes(search) ||
          `${s.firstName} ${s.middleName} ${s.lastName}`.toLowerCase().includes(search) ||
          s.email.toLowerCase().includes(search),
      );
    }
    if (filterCampus && filterCampus !== 'all') {
      list = list.filter((s) => s.campusId === filterCampus);
    }
    if (filterProgramme && filterProgramme !== 'all') {
      list = list.filter((s) => s.programmeId === filterProgramme);
    }

    res.json({
      students: list,
      servedByCampus: resolution.effectiveCampusId,
      failoverRedirected: resolution.redirected,
      requestedCampus,
    });
  });

  app.get('/api/students/:id/history', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const student = engine.students.find((s) => s.id === req.params.id || s.studentId === req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found.' });
    if (user.role === 'student' && student.studentId !== user.linkedEntityId && student.ownerUid !== user.id) {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    const history = engine.recordHistory.filter((h) => h.recordType === 'student' && h.recordId === student.id);
    res.json({ history });
  });

  app.post('/api/students', requireAuth, requireRoles('university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const studentId = sanitizeText(req.body?.studentId, 40);
    const firstName = sanitizeText(req.body?.firstName, 80);
    const middleName = sanitizeText(req.body?.middleName, 80);
    const lastName = sanitizeText(req.body?.lastName, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 40);
    const gender = (['Female', 'Male', 'Other'].includes(req.body?.gender) ? req.body.gender : 'Other') as 'Female' | 'Male' | 'Other';
    const dateOfBirth = sanitizeText(req.body?.dateOfBirth, 32) || '2004-01-01';
    const address = sanitizeText(req.body?.address, 240);
    const admissionDate = sanitizeText(req.body?.admissionDate, 32) || new Date().toISOString().slice(0, 10);
    const programmeId = sanitizeText(req.body?.programmeId, 64) || 'prog-cs';
    const departmentId = sanitizeText(req.body?.departmentId, 64) || 'dept-cs';
    const campusId = sanitizeText(req.body?.campusId, 64) || 'campus-a';
    const yearOfStudy = Math.max(1, Math.min(8, Number(req.body?.yearOfStudy) || 1));
    const currentSemester = Math.max(1, Math.min(3, Number(req.body?.currentSemester) || 1));

    if (!studentId || !firstName || !lastName || !email) {
      return res.status(400).json({ error: 'Student ID, first name, last name, and email are required.' });
    }

    if (engine.students.some((s) => s.studentId.toLowerCase() === studentId.toLowerCase() || s.email.toLowerCase() === email)) {
      return res.status(409).json({ error: `Duplicate Student ID (${studentId}) or email already exists.` });
    }

    const now = new Date().toISOString();
    const prog = engine.programmes.find((p) => p.id === programmeId);
    const newStudent: StudentRecord = {
      id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      studentId,
      ownerUid: `usr-${studentId.replace(/[^a-zA-Z0-9]/g, '')}`,
      firstName,
      middleName,
      lastName,
      email,
      phone,
      gender,
      dateOfBirth,
      address,
      admissionDate,
      programmeId,
      programmeTitle: prog?.title || programmeId,
      departmentId,
      campusId,
      yearOfStudy,
      currentSemester,
      status: 'Active',
      version: 1,
      lastModifiedByCampus: campusId,
      createdAt: now,
      updatedAt: now,
    };

    engine.students.unshift(newStudent);
    engine.recordHistory.unshift({
      id: `hist-${newStudent.id}-v1`,
      recordType: 'student',
      recordId: newStudent.id,
      version: 1,
      changedBy: req.authUser!.email,
      campusId,
      summary: `Registered student at ${campusId}`,
      snapshot: structuredClone(newStudent) as unknown as Record<string, unknown>,
      timestamp: now,
    });
    engine.addAudit({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      campusId,
      action: 'CREATE_STUDENT',
      resourceType: 'student',
      resourceId: studentId,
      outcome: 'SUCCESS',
      details: `Registered student ${firstName} ${lastName} (${studentId}) at ${campusId}.`,
    });
    engine.enqueueAndDispatchSync({
      sourceCampus: campusId,
      recordType: 'student',
      recordId: newStudent.id,
      previousVersion: 0,
      currentVersion: 1,
      payload: newStudent as unknown as Record<string, unknown>,
    });

    res.status(201).json({ student: newStudent });
  });

  app.put('/api/students/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const student = engine.students.find((s) => s.id === req.params.id || s.studentId === req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found.' });

    const isOwnerStudent =
      user.role === 'student' &&
      (student.studentId === user.linkedEntityId || student.ownerUid === user.id || student.email.toLowerCase() === user.email.toLowerCase());

    if (user.role !== 'university_admin' && user.role !== 'system_admin' && !isOwnerStudent) {
      engine.addAudit({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        campusId: user.campusId,
        action: 'UNAUTHORIZED_STUDENT_UPDATE',
        resourceType: 'student',
        resourceId: student.studentId,
        outcome: 'DENIED',
        details: 'Attempted unauthorized student record modification.',
      });
      return res.status(403).json({ error: 'Forbidden: You cannot modify this student record.' });
    }

    const expectedVersion = Number(req.body?.expectedVersion ?? student.version);
    const sourceCampus = sanitizeText(req.body?.sourceCampus, 64) || user.campusId;

    const allowedUpdates: Partial<StudentRecord> = isOwnerStudent
      ? {
          phone: sanitizeText(req.body?.phone, 40) || student.phone,
          address: sanitizeText(req.body?.address, 240) || student.address,
        }
      : {
          firstName: req.body?.firstName ? sanitizeText(req.body.firstName, 80) : student.firstName,
          middleName: req.body?.middleName !== undefined ? sanitizeText(req.body.middleName, 80) : student.middleName,
          lastName: req.body?.lastName ? sanitizeText(req.body.lastName, 80) : student.lastName,
          email: req.body?.email ? sanitizeText(req.body.email, 160).toLowerCase() : student.email,
          phone: req.body?.phone !== undefined ? sanitizeText(req.body.phone, 40) : student.phone,
          address: req.body?.address !== undefined ? sanitizeText(req.body.address, 240) : student.address,
          programmeId: req.body?.programmeId ? sanitizeText(req.body.programmeId, 64) : student.programmeId,
          departmentId: req.body?.departmentId ? sanitizeText(req.body.departmentId, 64) : student.departmentId,
          campusId: req.body?.campusId ? sanitizeText(req.body.campusId, 64) : student.campusId,
          yearOfStudy: req.body?.yearOfStudy ? Number(req.body.yearOfStudy) : student.yearOfStudy,
          currentSemester: req.body?.currentSemester ? Number(req.body.currentSemester) : student.currentSemester,
          status: ['Active', 'Suspended', 'Graduated', 'Deferred'].includes(req.body?.status)
            ? req.body.status
            : student.status,
        };

    const result = engine.updateStudentWithOCC({
      id: student.id,
      expectedVersion,
      sourceCampus,
      actorEmail: user.email,
      actorRole: user.role,
      updates: allowedUpdates,
    });

    if (!result.ok) {
      return res.status(result.status).json({
        error: result.message,
        conflict: result.conflict,
        latest: result.latest,
      });
    }

    res.json({ student: result.student });
  });

  app.get('/api/students/export/csv', requireAuth, requireRoles('university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const header = 'StudentID,FirstName,MiddleName,LastName,Email,Phone,Programme,Campus,Year,Semester,Status,Version\n';
    const rows = engine.students
      .map((s) =>
        [
          s.studentId,
          s.firstName,
          s.middleName,
          s.lastName,
          s.email,
          s.phone,
          s.programmeTitle || s.programmeId,
          s.campusId,
          s.yearOfStudy,
          s.currentSemester,
          s.status,
          s.version,
        ]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="duims-students-export.csv"');
    res.send(header + rows);
  });

  // ---------------------------------------------------------------------------
  // COURSES, REGISTRATIONS & LECTURERS
  // ---------------------------------------------------------------------------
  app.get('/api/courses', requireAuth, (req: AuthedRequest, res) => {
    const requestedCampus = sanitizeText(req.query.campusId, 64) || req.authUser!.campusId;
    const resolution = engine.resolveReadNode(requestedCampus);
    let list = Object.values(resolution.replica.courses);

    const search = sanitizeText(req.query.search, 120).toLowerCase();
    const filterCampus = sanitizeText(req.query.filterCampus, 64);
    const filterProgramme = sanitizeText(req.query.programmeId, 64);

    if (search) {
      list = list.filter(
        (c) =>
          c.courseCode.toLowerCase().includes(search) ||
          c.courseName.toLowerCase().includes(search),
      );
    }
    if (filterCampus && filterCampus !== 'all') list = list.filter((c) => c.campusId === filterCampus);
    if (filterProgramme && filterProgramme !== 'all') list = list.filter((c) => c.programmeId === filterProgramme);

    res.json({
      courses: list,
      servedByCampus: resolution.effectiveCampusId,
      failoverRedirected: resolution.redirected,
    });
  });

  app.post('/api/courses', requireAuth, requireRoles('university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const courseCode = sanitizeText(req.body?.courseCode, 32).toUpperCase();
    const courseName = sanitizeText(req.body?.courseName, 160);
    const description = sanitizeText(req.body?.description, 600);
    const departmentId = sanitizeText(req.body?.departmentId, 64) || 'dept-cs';
    const programmeId = sanitizeText(req.body?.programmeId, 64) || 'prog-cs';
    const creditHours = Math.max(1, Math.min(12, Number(req.body?.creditHours) || 3));
    const academicYear = sanitizeText(req.body?.academicYear, 24) || '2025/2026';
    const semester = Math.max(1, Math.min(3, Number(req.body?.semester) || 1));
    const campusId = sanitizeText(req.body?.campusId, 64) || 'campus-a';
    const lecturerId = sanitizeText(req.body?.lecturerId, 64);

    if (!courseCode || !courseName) {
      return res.status(400).json({ error: 'Course code and course name are required.' });
    }
    if (engine.courses.some((c) => c.courseCode.toLowerCase() === courseCode.toLowerCase())) {
      return res.status(409).json({ error: `Course code ${courseCode} already exists.` });
    }

    const now = new Date().toISOString();
    const course: CourseRecord = {
      id: `crs-${Date.now()}`,
      courseCode,
      courseName,
      description,
      departmentId,
      programmeId,
      creditHours,
      academicYear,
      semester,
      campusId,
      lecturerId,
      status: 'Active',
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    engine.courses.unshift(course);
    engine.enqueueAndDispatchSync({
      sourceCampus: campusId,
      recordType: 'course',
      recordId: course.id,
      previousVersion: 0,
      currentVersion: 1,
      payload: course as unknown as Record<string, unknown>,
    });
    res.status(201).json({ course });
  });

  app.put('/api/courses/:id', requireAuth, requireRoles('university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const idx = engine.courses.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Course not found.' });
    const current = engine.courses[idx];
    const nextVersion = current.version + 1;
    const updated: CourseRecord = {
      ...current,
      courseName: req.body?.courseName ? sanitizeText(req.body.courseName, 160) : current.courseName,
      description: req.body?.description !== undefined ? sanitizeText(req.body.description, 600) : current.description,
      lecturerId: req.body?.lecturerId !== undefined ? sanitizeText(req.body.lecturerId, 64) : current.lecturerId,
      campusId: req.body?.campusId ? sanitizeText(req.body.campusId, 64) : current.campusId,
      creditHours: req.body?.creditHours ? Number(req.body.creditHours) : current.creditHours,
      status: ['Active', 'Archived'].includes(req.body?.status) ? req.body.status : current.status,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    };
    engine.courses[idx] = updated;
    engine.enqueueAndDispatchSync({
      sourceCampus: updated.campusId,
      recordType: 'course',
      recordId: updated.id,
      previousVersion: current.version,
      currentVersion: nextVersion,
      payload: updated as unknown as Record<string, unknown>,
    });
    res.json({ course: updated });
  });

  app.delete('/api/courses/:id', requireAuth, requireRoles('university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const idx = engine.courses.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Course not found.' });
    engine.courses[idx].status = 'Archived';
    engine.courses[idx].version += 1;
    engine.courses[idx].updatedAt = new Date().toISOString();
    engine.enqueueAndDispatchSync({
      sourceCampus: engine.courses[idx].campusId,
      recordType: 'course',
      recordId: engine.courses[idx].id,
      previousVersion: engine.courses[idx].version - 1,
      currentVersion: engine.courses[idx].version,
      payload: engine.courses[idx] as unknown as Record<string, unknown>,
    });
    res.json({ course: engine.courses[idx] });
  });

  app.get('/api/registrations', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    let list = engine.registrations;
    if (user.role === 'student') {
      list = list.filter((r) => r.studentId === user.linkedEntityId);
    }
    res.json({ registrations: list });
  });

  app.post('/api/registrations', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const studentId =
      user.role === 'student' ? user.linkedEntityId || sanitizeText(req.body?.studentId, 40) : sanitizeText(req.body?.studentId, 40);
    const courseId = sanitizeText(req.body?.courseId, 64);

    if (!studentId || !courseId) {
      return res.status(400).json({ error: 'Student ID and Course ID are required.' });
    }

    const student = engine.students.find((s) => s.studentId === studentId || s.id === studentId);
    const course = engine.courses.find((c) => c.id === courseId || c.courseCode === courseId);
    if (!student || !course) {
      return res.status(404).json({ error: 'Student or Course not found.' });
    }

    if (
      engine.registrations.some(
        (r) => r.studentId === student.studentId && r.courseId === course.id && r.status === 'Enrolled',
      )
    ) {
      return res.status(409).json({ error: `Student ${student.studentId} is already enrolled in ${course.courseCode}.` });
    }

    const reg: CourseRegistration = {
      id: `reg-${Date.now()}`,
      studentId: student.studentId,
      courseId: course.id,
      courseCode: course.courseCode,
      campusId: student.campusId,
      academicYear: course.academicYear,
      semester: course.semester,
      registeredAt: new Date().toISOString(),
      status: 'Enrolled',
    };
    engine.registrations.unshift(reg);
    res.status(201).json({ registration: reg });
  });

  app.get('/api/lecturers', requireAuth, (req: AuthedRequest, res) => {
    const resolution = engine.resolveReadNode(sanitizeText(req.query.campusId, 64) || req.authUser!.campusId);
    let list = Object.values(resolution.replica.lecturers);
    const filterCampus = sanitizeText(req.query.filterCampus, 64);
    if (filterCampus && filterCampus !== 'all') list = list.filter((l) => l.campusId === filterCampus);
    res.json({ lecturers: list, servedByCampus: resolution.effectiveCampusId });
  });

  app.post('/api/lecturers', requireAuth, requireRoles('university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const lecturerId = sanitizeText(req.body?.lecturerId, 40);
    const firstName = sanitizeText(req.body?.firstName, 80);
    const lastName = sanitizeText(req.body?.lastName, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 40);
    const departmentId = sanitizeText(req.body?.departmentId, 64) || 'dept-cs';
    const specialization = sanitizeText(req.body?.specialization, 180);
    const campusId = sanitizeText(req.body?.campusId, 64) || 'campus-a';

    if (!lecturerId || !firstName || !lastName || !email) {
      return res.status(400).json({ error: 'Lecturer ID, name, and email are required.' });
    }
    if (engine.lecturers.some((l) => l.lecturerId === lecturerId)) {
      return res.status(409).json({ error: 'Lecturer ID already exists.' });
    }

    const now = new Date().toISOString();
    const lec: LecturerRecord = {
      id: `lec-${Date.now()}`,
      lecturerId,
      ownerUid: `usr-${lecturerId}`,
      firstName,
      lastName,
      email,
      phone,
      departmentId,
      specialization,
      campusId,
      employmentStatus: 'Active',
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    engine.lecturers.unshift(lec);
    engine.enqueueAndDispatchSync({
      sourceCampus: campusId,
      recordType: 'lecturer',
      recordId: lec.id,
      previousVersion: 0,
      currentVersion: 1,
      payload: lec as unknown as Record<string, unknown>,
    });
    res.status(201).json({ lecturer: lec });
  });

  app.put('/api/lecturers/:id', requireAuth, requireRoles('university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const idx = engine.lecturers.findIndex((l) => l.id === req.params.id || l.lecturerId === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Lecturer not found.' });
    const current = engine.lecturers[idx];
    const nextVersion = current.version + 1;
    const updated: LecturerRecord = {
      ...current,
      firstName: req.body?.firstName ? sanitizeText(req.body.firstName, 80) : current.firstName,
      lastName: req.body?.lastName ? sanitizeText(req.body.lastName, 80) : current.lastName,
      specialization: req.body?.specialization ? sanitizeText(req.body.specialization, 180) : current.specialization,
      campusId: req.body?.campusId ? sanitizeText(req.body.campusId, 64) : current.campusId,
      employmentStatus: ['Active', 'On Leave', 'Adjunct', 'Inactive'].includes(req.body?.employmentStatus)
        ? req.body.employmentStatus
        : current.employmentStatus,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    };
    engine.lecturers[idx] = updated;
    engine.enqueueAndDispatchSync({
      sourceCampus: updated.campusId,
      recordType: 'lecturer',
      recordId: updated.id,
      previousVersion: current.version,
      currentVersion: nextVersion,
      payload: updated as unknown as Record<string, unknown>,
    });
    res.json({ lecturer: updated });
  });

  // ---------------------------------------------------------------------------
  // EXAMINATIONS & EXAMINATION RESULTS (STRICT CONTROLLED UPDATES)
  // ---------------------------------------------------------------------------
  app.get('/api/examinations', requireAuth, (_req, res) => {
    res.json({ examinations: engine.examinations });
  });

  app.post('/api/examinations', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    const examCode = sanitizeText(req.body?.examCode, 32).toUpperCase();
    const title = sanitizeText(req.body?.title, 160);
    const courseCode = sanitizeText(req.body?.courseCode, 32);
    const examType = (['Final Exam', 'Midterm', 'Practical', 'Assignment'].includes(req.body?.examType)
      ? req.body.examType
      : 'Final Exam') as Examination['examType'];
    const campusId = sanitizeText(req.body?.campusId, 64) || 'campus-a';
    const examDate = sanitizeText(req.body?.examDate, 32) || '2026-12-20';
    const maxMarks = Math.max(10, Math.min(200, Number(req.body?.maxMarks) || 100));

    if (!examCode || !title || !courseCode) {
      return res.status(400).json({ error: 'Exam code, title, and course code are required.' });
    }
    const exam: Examination = {
      id: `exm-${Date.now()}`,
      examCode,
      title,
      courseCode,
      examType,
      academicYear: '2025/2026',
      semester: Number(req.body?.semester) || 1,
      campusId,
      examDate,
      maxMarks,
      status: 'Scheduled',
    };
    engine.examinations.unshift(exam);
    res.status(201).json({ examination: exam });
  });

  app.get('/api/results', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const requestedCampus = sanitizeText(req.query.campusId, 64) || user.campusId;
    const resolution = engine.resolveReadNode(requestedCampus);
    let list = Object.values(resolution.replica.results);

    // STRICT CONFIDENTIALITY: Students ONLY see their own PUBLISHED results
    if (user.role === 'student') {
      const requestedStudent = sanitizeText(req.query.studentId, 40);
      if (requestedStudent && requestedStudent !== user.linkedEntityId) {
        engine.addAudit({
          actorId: user.id,
          actorEmail: user.email,
          actorRole: user.role,
          campusId: user.campusId,
          action: 'UNAUTHORIZED_RESULTS_ACCESS',
          resourceType: 'examination_result',
          resourceId: requestedStudent,
          outcome: 'DENIED',
          details: `Student ${user.email} attempted to query results for ${requestedStudent}.`,
        });
        return res.status(403).json({ error: 'Forbidden: Students may only view their own published results.' });
      }
      list = list.filter(
        (r) => (r.studentId === user.linkedEntityId || r.studentUid === user.id) && r.publicationStatus === 'Published',
      );
    } else if (user.role === 'lecturer') {
      const myCourses = new Set(engine.courses.filter((c) => c.lecturerId === user.linkedEntityId).map((c) => c.courseCode));
      list = list.filter((r) => r.lecturerId === user.linkedEntityId || myCourses.has(r.courseCode));
    }

    const courseCode = sanitizeText(req.query.courseCode, 32);
    const studentQuery = sanitizeText(req.query.studentId, 40).toLowerCase();
    if (courseCode && courseCode !== 'all') list = list.filter((r) => r.courseCode === courseCode);
    if (studentQuery) {
      list = list.filter(
        (r) =>
          r.studentId.toLowerCase().includes(studentQuery) ||
          (r.studentName || '').toLowerCase().includes(studentQuery),
      );
    }

    res.json({
      results: list,
      servedByCampus: resolution.effectiveCampusId,
      failoverRedirected: resolution.redirected,
    });
  });

  app.post('/api/results', requireAuth, requireRoles('lecturer', 'university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const studentId = sanitizeText(req.body?.studentId, 40);
    const courseCode = sanitizeText(req.body?.courseCode, 32);
    const examType = (['Final Exam', 'Midterm', 'Practical', 'Assignment'].includes(req.body?.examType)
      ? req.body.examType
      : 'Final Exam') as ExaminationResult['examType'];
    const marksObtained = Number(req.body?.marksObtained);
    const maxMarks = Number(req.body?.maxMarks) || 100;

    if (!studentId || !courseCode || Number.isNaN(marksObtained) || marksObtained < 0 || marksObtained > maxMarks) {
      return res.status(400).json({ error: 'Valid student ID, course code, and marks within range are required.' });
    }

    const student = engine.students.find((s) => s.studentId === studentId || s.id === studentId);
    const course = engine.courses.find((c) => c.courseCode === courseCode);
    if (!student || !course) {
      return res.status(404).json({ error: 'Referenced student or course not found.' });
    }

    // Lecturers can only enter marks for courses assigned to them
    if (user.role === 'lecturer' && course.lecturerId !== user.linkedEntityId) {
      engine.addAudit({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        campusId: user.campusId,
        action: 'UNAUTHORIZED_MARK_ENTRY',
        resourceType: 'examination_result',
        resourceId: `${studentId}:${courseCode}`,
        outcome: 'DENIED',
        details: `Lecturer ${user.email} is not assigned to ${courseCode}.`,
      });
      return res.status(403).json({ error: `Forbidden: You are not assigned to teach ${courseCode}.` });
    }

    const grade = engine.calculateGrade(marksObtained, maxMarks);
    const now = new Date().toISOString();
    const record: ExaminationResult = {
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      resultId: `RES-${Date.now().toString().slice(-6)}`,
      studentId: student.studentId,
      studentName: `${student.firstName} ${student.lastName}`,
      studentUid: student.ownerUid,
      courseCode: course.courseCode,
      courseName: course.courseName,
      examType,
      marksObtained,
      maxMarks,
      grade,
      academicYear: course.academicYear,
      semester: course.semester,
      lecturerId: user.linkedEntityId || course.lecturerId || user.id,
      campusId: course.campusId,
      publicationStatus: 'Draft', // Controlled publication workflow
      version: 1,
      lastModifiedBy: user.email,
      createdAt: now,
      updatedAt: now,
    };

    engine.results.unshift(record);
    engine.addAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      campusId: user.campusId,
      action: 'CREATE_EXAM_RESULT',
      resourceType: 'examination_result',
      resourceId: record.resultId,
      outcome: 'SUCCESS',
      details: `Entered ${marksObtained}/${maxMarks} (${grade}) for ${student.studentId} in ${course.courseCode}.`,
    });
    engine.enqueueAndDispatchSync({
      sourceCampus: user.campusId,
      recordType: 'examination_result',
      recordId: record.id,
      previousVersion: 0,
      currentVersion: 1,
      payload: record as unknown as Record<string, unknown>,
    });

    res.status(201).json({ result: record });
  });

  app.put('/api/results/:id', requireAuth, requireRoles('lecturer', 'university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const idx = engine.results.findIndex((r) => r.id === req.params.id || r.resultId === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Examination result not found.' });

    const current = engine.results[idx];
    const expectedVersion = Number(req.body?.expectedVersion ?? current.version);

    if (expectedVersion !== current.version) {
      return res.status(409).json({
        error: 'This record has been modified by another campus. Please refresh and review the latest information before submitting your changes.',
        latest: current,
      });
    }

    // Lecturers cannot edit already Published results or publish results directly
    if (user.role === 'lecturer') {
      if (current.publicationStatus === 'Published') {
        engine.addAudit({
          actorId: user.id,
          actorEmail: user.email,
          actorRole: user.role,
          campusId: user.campusId,
          action: 'LOCKED_RESULT_EDIT_ATTEMPT',
          resourceType: 'examination_result',
          resourceId: current.resultId,
          outcome: 'DENIED',
          details: 'Lecturer attempted to modify an already published examination result.',
        });
        return res.status(403).json({ error: 'Published examination results are locked. Contact University Administration for amendments.' });
      }
      if (req.body?.publicationStatus && req.body.publicationStatus !== current.publicationStatus) {
        return res.status(403).json({ error: 'Only University Administrators can approve or publish examination results.' });
      }
    }

    const marksObtained = req.body?.marksObtained !== undefined ? Number(req.body.marksObtained) : current.marksObtained;
    const maxMarks = current.maxMarks;
    if (Number.isNaN(marksObtained) || marksObtained < 0 || marksObtained > maxMarks) {
      return res.status(400).json({ error: 'Marks out of valid range.' });
    }

    const nextStatus =
      req.body?.publicationStatus && ['Draft', 'Approved', 'Published'].includes(req.body.publicationStatus)
        ? req.body.publicationStatus
        : current.publicationStatus;

    const nextVersion = current.version + 1;
    const updated: ExaminationResult = {
      ...current,
      marksObtained,
      grade: engine.calculateGrade(marksObtained, maxMarks),
      publicationStatus: nextStatus,
      version: nextVersion,
      lastModifiedBy: user.email,
      updatedAt: new Date().toISOString(),
    };

    engine.results[idx] = updated;
    engine.addAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      campusId: user.campusId,
      action: nextStatus !== current.publicationStatus ? `RESULT_STATUS_${nextStatus.toUpperCase()}` : 'UPDATE_EXAM_RESULT',
      resourceType: 'examination_result',
      resourceId: updated.resultId,
      outcome: 'SUCCESS',
      details: `Updated ${updated.resultId} to ${updated.marksObtained}/${updated.maxMarks} (${updated.grade}), status=${updated.publicationStatus}, v${nextVersion}.`,
    });
    engine.enqueueAndDispatchSync({
      sourceCampus: user.campusId,
      recordType: 'examination_result',
      recordId: updated.id,
      previousVersion: current.version,
      currentVersion: nextVersion,
      payload: updated as unknown as Record<string, unknown>,
    });

    res.json({ result: updated });
  });

  // ---------------------------------------------------------------------------
  // DISTRIBUTED SYSTEM INFRASTRUCTURE, SYNC, CONFLICTS, FAILURE & RECOVERY
  // ---------------------------------------------------------------------------
  app.get('/api/distributed/overview', requireAuth, requireRoles('system_admin', 'university_admin'), (_req, res) => {
    const replicaSummaries = Object.values(engine.replicas).map((rep) => ({
      campusId: rep.campusId,
      campusName: rep.campusName,
      lastSyncedAt: rep.lastSyncedAt,
      syncLagCount: rep.syncLagCount,
      counts: {
        students: Object.keys(rep.students).length,
        courses: Object.keys(rep.courses).length,
        lecturers: Object.keys(rep.lecturers).length,
        results: Object.keys(rep.results).length,
      },
    }));

    res.json({
      campuses: engine.campuses,
      campusServers: engine.campusServers,
      replicaSummaries,
      syncEvents: engine.syncEvents.slice(0, 120),
      syncLogs: engine.syncLogs.slice(0, 120),
      conflicts: engine.conflicts,
      healthLogs: engine.healthLogs.slice(0, 60),
    });
  });

  app.get('/api/distributed/replicas/:campusId', requireAuth, requireRoles('system_admin', 'university_admin'), (req, res) => {
    const resolution = engine.resolveReadNode(req.params.campusId);
    res.json({
      requestedCampus: req.params.campusId,
      servedByCampus: resolution.effectiveCampusId,
      failoverRedirected: resolution.redirected,
      replica: resolution.replica,
    });
  });

  app.post('/api/distributed/sync/run', requireAuth, requireRoles('system_admin'), (_req, res) => {
    const result = engine.processPendingSyncEvents();
    res.json({ result });
  });

  app.post('/api/distributed/sync/retry/:id', requireAuth, requireRoles('system_admin'), (req, res) => {
    const ev = engine.syncEvents.find((e) => e.id === req.params.id);
    if (!ev) return res.status(404).json({ error: 'Sync event not found.' });
    const ok = engine.deliverSingleEvent(ev);
    engine.recomputeReplicaLag();
    res.json({ ok, event: ev });
  });

  app.post('/api/distributed/conflicts/resolve/:id', requireAuth, requireRoles('system_admin', 'university_admin'), (req: AuthedRequest, res) => {
    const conflict = engine.conflicts.find((c) => c.id === req.params.id);
    if (!conflict) return res.status(404).json({ error: 'Conflict not found.' });

    const action = req.body?.action === 'dismiss' ? 'dismiss' : 'retry';
    if (action === 'dismiss') {
      conflict.status = 'Dismissed';
      conflict.resolvedAt = new Date().toISOString();
      return res.json({ conflict });
    }

    if (conflict.recordType === 'student') {
      const current = engine.students.find((s) => s.id === conflict.recordId);
      if (!current) return res.status(404).json({ error: 'Authoritative student record missing.' });
      const retryResult = engine.updateStudentWithOCC({
        id: current.id,
        expectedVersion: current.version, // Retry using latest version!
        sourceCampus: conflict.sourceCampus,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        updates: conflict.attemptedChanges as Partial<StudentRecord>,
      });
      if (!retryResult.ok) {
        return res.status(retryResult.status).json({ error: retryResult.message });
      }
      conflict.status = 'Resolved - Retried';
      conflict.resolvedAt = new Date().toISOString();
      return res.json({ conflict, student: retryResult.student });
    }

    conflict.status = 'Resolved - Retried';
    conflict.resolvedAt = new Date().toISOString();
    res.json({ conflict });
  });

  app.post('/api/distributed/nodes/:campusId/fail', requireAuth, requireRoles('system_admin'), (req: AuthedRequest, res) => {
    const srv = engine.simulateCampusFailure(req.params.campusId, req.authUser!.email);
    if (!srv) return res.status(404).json({ error: 'Campus server not found.' });
    res.json({ server: srv });
  });

  app.post('/api/distributed/nodes/:campusId/restore', requireAuth, requireRoles('system_admin'), (req: AuthedRequest, res) => {
    const result = engine.restoreCampusServer(req.params.campusId, req.authUser!.email);
    if (!result) return res.status(404).json({ error: 'Campus server not found.' });
    res.json(result);
  });

  // ---------------------------------------------------------------------------
  // SYSTEM ADMINISTRATION: USERS, ROLES, AUDIT, BACKUPS, PERFORMANCE, SETTINGS
  // ---------------------------------------------------------------------------
  app.get('/api/system/users', requireAuth, requireRoles('system_admin'), (_req, res) => {
    res.json({
      users: engine.users.map(toPublicUser),
      loginHistory: engine.loginHistory.slice(0, 60),
    });
  });

  app.post('/api/system/users', requireAuth, requireRoles('system_admin'), (req: AuthedRequest, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const username = sanitizeText(req.body?.username, 60) || email.split('@')[0];
    const displayName = sanitizeText(req.body?.displayName, 120);
    const role = (['student', 'lecturer', 'university_admin', 'system_admin'].includes(req.body?.role)
      ? req.body.role
      : 'student') as UserRole;
    const campusId = sanitizeText(req.body?.campusId, 64) || 'campus-a';
    const password = typeof req.body?.password === 'string' && req.body.password.length >= 8
      ? req.body.password
      : 'CampusUser2026!';

    if (!email || !displayName) return res.status(400).json({ error: 'Email and display name are required.' });
    if (engine.users.some((u) => u.email.toLowerCase() === email)) {
      return res.status(409).json({ error: 'User email already registered.' });
    }

    const now = new Date().toISOString();
    const account: UserAccount = {
      id: `usr-${Date.now()}`,
      username,
      email,
      displayName,
      passwordHash: hashPassword(password),
      role,
      campusId,
      linkedEntityId: sanitizeText(req.body?.linkedEntityId, 40) || undefined,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    engine.users.unshift(account);
    engine.addAudit({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      campusId,
      action: 'CREATE_USER',
      resourceType: 'user_account',
      resourceId: account.id,
      outcome: 'SUCCESS',
      details: `Provisioned user ${email} with role ${role}.`,
    });
    res.status(201).json({ user: toPublicUser(account) });
  });

  app.put('/api/system/users/:id', requireAuth, requireRoles('system_admin'), (req: AuthedRequest, res) => {
    const user = engine.users.find((u) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (req.body?.displayName) user.displayName = sanitizeText(req.body.displayName, 120);
    if (['student', 'lecturer', 'university_admin', 'system_admin'].includes(req.body?.role)) {
      user.role = req.body.role;
    }
    if (req.body?.campusId) user.campusId = sanitizeText(req.body.campusId, 64);
    if (typeof req.body?.isActive === 'boolean') user.isActive = req.body.isActive;
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length >= 8) {
      user.passwordHash = hashPassword(req.body.newPassword);
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
    }
    user.updatedAt = new Date().toISOString();

    engine.addAudit({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      campusId: user.campusId,
      action: 'UPDATE_USER_RBAC',
      resourceType: 'user_account',
      resourceId: user.id,
      outcome: 'SUCCESS',
      details: `Updated user ${user.email}: role=${user.role}, active=${user.isActive}.`,
    });
    res.json({ user: toPublicUser(user) });
  });

  app.get('/api/system/roles', requireAuth, requireRoles('system_admin'), (_req, res) => {
    res.json({ roles: Object.values(ROLE_DEFINITIONS) });
  });

  app.get('/api/system/audit-logs', requireAuth, requireRoles('system_admin', 'university_admin'), (_req, res) => {
    res.json({ auditLogs: engine.auditLogs, loginHistory: engine.loginHistory });
  });

  app.get('/api/system/backups', requireAuth, requireRoles('system_admin'), (_req, res) => {
    res.json({
      backups: engine.backupLogs.map(({ snapshotData: _omit, ...rest }) => rest),
    });
  });

  app.post('/api/system/backups', requireAuth, requireRoles('system_admin'), (req: AuthedRequest, res) => {
    const notes = sanitizeText(req.body?.notes, 200) || 'Manual administrative backup';
    const bkp = engine.createBackup(req.authUser!.email, notes);
    const { snapshotData: _omit, ...summary } = bkp;
    res.status(201).json({ backup: summary });
  });

  app.post('/api/system/backups/:id/restore', requireAuth, requireRoles('system_admin'), (req: AuthedRequest, res) => {
    const restored = engine.restoreBackup(req.params.id, req.authUser!.email);
    if (!restored) return res.status(404).json({ error: 'Backup snapshot payload unavailable.' });
    const { snapshotData: _omit, ...summary } = restored;
    res.json({ backup: summary });
  });

  app.get('/api/system/backups/:id/download', requireAuth, requireRoles('system_admin'), (req, res) => {
    const bkp = engine.backupLogs.find((b) => b.id === req.params.id);
    if (!bkp || !bkp.snapshotData) return res.status(404).json({ error: 'Snapshot file not available.' });
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${bkp.id}.json"`);
    res.send(bkp.snapshotData);
  });

  app.get('/api/system/performance', requireAuth, requireRoles('system_admin', 'university_admin'), (_req, res) => {
    res.json(engine.getPerformanceSummary());
  });

  app.get('/api/system/settings', requireAuth, requireRoles('system_admin'), (_req, res) => {
    res.json({ systemSettings: engine.systemSettings, campuses: engine.campuses });
  });

  app.put('/api/system/settings', requireAuth, requireRoles('system_admin'), (req: AuthedRequest, res) => {
    if (typeof req.body?.autoSyncOnCommit === 'boolean') {
      engine.systemSettings.autoSyncOnCommit = req.body.autoSyncOnCommit;
    }
    if (typeof req.body?.maxFailedLoginAttempts === 'number') {
      engine.systemSettings.maxFailedLoginAttempts = Math.max(3, Math.min(10, req.body.maxFailedLoginAttempts));
    }
    if (Array.isArray(req.body?.gradingRules)) {
      engine.systemSettings.gradingRules = req.body.gradingRules;
    }
    res.json({ systemSettings: engine.systemSettings });
  });

  app.post('/api/system/campuses', requireAuth, requireRoles('system_admin'), (req: AuthedRequest, res) => {
    const code = sanitizeText(req.body?.code, 32).toUpperCase();
    const name = sanitizeText(req.body?.name, 120);
    const shortName = sanitizeText(req.body?.shortName, 40) || name;
    const city = sanitizeText(req.body?.city, 80);
    const address = sanitizeText(req.body?.address, 240);
    if (!code || !name) return res.status(400).json({ error: 'Campus code and name are required.' });

    const id = `campus-${code.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    if (engine.campuses.some((c) => c.id === id)) return res.status(409).json({ error: 'Campus already exists.' });
    const now = new Date().toISOString();
    const campus: Campus = {
      id,
      code,
      name,
      shortName,
      city,
      address,
      phone: sanitizeText(req.body?.phone, 40),
      email: sanitizeText(req.body?.email, 120),
      createdAt: now,
      updatedAt: now,
    };
    engine.campuses.push(campus);
    engine.campusServers.push({
      id: `srv-${id}`,
      campusId: id,
      campusName: name,
      nodeHostname: `app-node-${code.toLowerCase()}.antixor.internal`,
      region: city || 'Regional Node',
      serverStatus: 'ONLINE',
      databaseStatus: 'SYNCHRONIZED',
      cpuLoadPct: 15,
      memoryUsagePct: 30,
      baseLatencyMs: 25,
      lastHeartbeatAt: now,
      lastSyncAt: now,
      failureDetectedAt: null,
      totalUptimeMs: 1000,
      totalDowntimeMs: 0,
      observedStartedAt: Date.now() - 1000,
      redirectedToCampusId: null,
    });
    engine.replicas[id] = {
      campusId: id,
      campusName: name,
      lastSyncedAt: now,
      syncLagCount: 0,
      students: Object.fromEntries(engine.students.map((s) => [s.id, structuredClone(s)])),
      courses: Object.fromEntries(engine.courses.map((c) => [c.id, structuredClone(c)])),
      lecturers: Object.fromEntries(engine.lecturers.map((l) => [l.id, structuredClone(l)])),
      results: Object.fromEntries(engine.results.map((r) => [r.id, structuredClone(r)])),
    };
    res.status(201).json({ campus });
  });

  // ---------------------------------------------------------------------------
  // COMMUNICATION & PUBLIC CONTENT MANAGEMENT
  // ---------------------------------------------------------------------------
  app.get('/api/communication/overview', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const announcements = engine.announcements.filter(
      (a) =>
        a.audience === 'All' ||
        (user.role === 'student' && a.audience === 'Students') ||
        (user.role === 'lecturer' && a.audience === 'Lecturers') ||
        user.role === 'university_admin' ||
        user.role === 'system_admin',
    );
    res.json({
      announcements,
      notifications: engine.notifications.slice(0, 30),
      applications:
        user.role === 'university_admin' || user.role === 'system_admin' ? engine.applications : [],
    });
  });

  app.post('/api/announcements', requireAuth, requireRoles('university_admin', 'system_admin'), (req: AuthedRequest, res) => {
    const title = sanitizeText(req.body?.title, 160);
    const message = sanitizeText(req.body?.message, 1000);
    const audience = (['All', 'Students', 'Lecturers', 'Administrators'].includes(req.body?.audience)
      ? req.body.audience
      : 'All') as 'All' | 'Students' | 'Lecturers' | 'Administrators';
    const campusId = sanitizeText(req.body?.campusId, 64) || 'all';
    if (!title || !message) return res.status(400).json({ error: 'Title and message are required.' });
    const ann = {
      id: `ann-${Date.now()}`,
      title,
      message,
      audience,
      campusId,
      authorName: req.authUser!.displayName,
      createdAt: new Date().toISOString(),
    };
    engine.announcements.unshift(ann);
    res.status(201).json({ announcement: ann });
  });

  app.put('/api/content/university', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    const s = engine.universitySettings;
    if (req.body?.universityName) s.universityName = sanitizeText(req.body.universityName, 120);
    if (req.body?.shortBrand) s.shortBrand = sanitizeText(req.body.shortBrand, 32);
    if (req.body?.tagline) s.tagline = sanitizeText(req.body.tagline, 160);
    if (req.body?.heroTitle) s.heroTitle = sanitizeText(req.body.heroTitle, 160);
    if (req.body?.heroHighlight) s.heroHighlight = sanitizeText(req.body.heroHighlight, 60);
    if (req.body?.heroSubtitle) s.heroSubtitle = sanitizeText(req.body.heroSubtitle, 500);
    if (req.body?.aboutTitle) s.aboutTitle = sanitizeText(req.body.aboutTitle, 160);
    if (req.body?.aboutDescription) s.aboutDescription = sanitizeText(req.body.aboutDescription, 1000);
    if (req.body?.contactEmail) s.contactEmail = sanitizeText(req.body.contactEmail, 120);
    if (req.body?.contactPhone) s.contactPhone = sanitizeText(req.body.contactPhone, 40);
    if (req.body?.headquartersAddress) s.headquartersAddress = sanitizeText(req.body.headquartersAddress, 240);
    if (req.body?.stats) {
      s.stats = {
        rankingLabel: sanitizeText(req.body.stats.rankingLabel, 40) || s.stats.rankingLabel,
        rankingSublabel: sanitizeText(req.body.stats.rankingSublabel, 60) || s.stats.rankingSublabel,
        programmesCount: sanitizeText(req.body.stats.programmesCount, 40) || s.stats.programmesCount,
        programmesSublabel: sanitizeText(req.body.stats.programmesSublabel, 60) || s.stats.programmesSublabel,
        studentsCount: sanitizeText(req.body.stats.studentsCount, 40) || s.stats.studentsCount,
        studentsSublabel: sanitizeText(req.body.stats.studentsSublabel, 60) || s.stats.studentsSublabel,
        employmentRate: sanitizeText(req.body.stats.employmentRate, 40) || s.stats.employmentRate,
        employmentSublabel: sanitizeText(req.body.stats.employmentSublabel, 60) || s.stats.employmentSublabel,
      };
    }
    s.updatedAt = new Date().toISOString();
    res.json({ universitySettings: s });
  });

  app.post('/api/content/programmes', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    const code = sanitizeText(req.body?.code, 32).toUpperCase();
    const title = sanitizeText(req.body?.title, 140);
    const category = sanitizeText(req.body?.category, 80) || 'Academic Studies';
    const level = (['Undergraduate', 'Postgraduate', 'Diploma & Certificate', 'Online Learning'].includes(req.body?.level)
      ? req.body.level
      : 'Undergraduate') as Programme['level'];
    const description = sanitizeText(req.body?.description, 800);
    const durationYears = Math.max(1, Math.min(8, Number(req.body?.durationYears) || 4));
    if (!code || !title || !description) return res.status(400).json({ error: 'Code, title, and description required.' });

    const prog: Programme = {
      id: `prog-${Date.now()}`,
      code,
      title,
      category,
      level,
      departmentId: sanitizeText(req.body?.departmentId, 64) || 'dept-cs',
      description,
      durationYears,
      campusIds: Array.isArray(req.body?.campusIds) && req.body.campusIds.length ? req.body.campusIds : ['campus-a'],
      tuitionPerSemester: sanitizeText(req.body?.tuitionPerSemester, 40) || '$2,200',
      imageUrl: '/src/assets/images/programs_students_lab_1796739252954.jpg',
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    engine.programmes.unshift(prog);
    res.status(201).json({ programme: prog });
  });

  app.delete('/api/content/programmes/:id', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    engine.programmes = engine.programmes.filter((p) => p.id !== req.params.id);
    res.json({ ok: true });
  });

  app.post('/api/content/news', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    const title = sanitizeText(req.body?.title, 180);
    const summary = sanitizeText(req.body?.summary, 400);
    const content = sanitizeText(req.body?.content, 4000) || summary;
    const campusId = sanitizeText(req.body?.campusId, 64) || 'campus-a';
    const category = sanitizeText(req.body?.category, 60) || 'University News';
    if (!title || !summary) return res.status(400).json({ error: 'Headline and summary are required.' });
    const article: NewsArticle = {
      id: `news-${Date.now()}`,
      title,
      summary,
      content,
      publishedDate: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
      campusId,
      category,
      imageUrl: '/src/assets/images/about_campus_courtyard_1796739253088.jpg',
      isPublished: true,
    };
    engine.news.unshift(article);
    res.status(201).json({ article });
  });

  app.delete('/api/content/news/:id', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    engine.news = engine.news.filter((n) => n.id !== req.params.id);
    res.json({ ok: true });
  });

  app.post('/api/content/events', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    const title = sanitizeText(req.body?.title, 160);
    const description = sanitizeText(req.body?.description, 600);
    const eventDate = sanitizeText(req.body?.eventDate, 32) || '2027-01-15';
    const timeRange = sanitizeText(req.body?.timeRange, 64) || '10:00 AM - 2:00 PM';
    const location = sanitizeText(req.body?.location, 120) || 'Campus A Main Hall';
    if (!title) return res.status(400).json({ error: 'Event title is required.' });
    const dt = new Date(eventDate);
    const evt: UniversityEvent = {
      id: `evt-${Date.now()}`,
      title,
      description,
      eventDate,
      dayNumber: String(dt.getDate() || 15).padStart(2, '0'),
      monthLabel: dt.toLocaleString('en-US', { month: 'short' }).toUpperCase() || 'JAN',
      timeRange,
      location,
      campusId: sanitizeText(req.body?.campusId, 64) || 'campus-a',
      imageUrl: '/src/assets/images/campus_seminar_event_1796739253377.jpg',
      registrationsCount: 0,
    };
    engine.events.unshift(evt);
    res.status(201).json({ event: evt });
  });

  app.delete('/api/content/events/:id', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    engine.events = engine.events.filter((e) => e.id !== req.params.id);
    res.json({ ok: true });
  });

  app.post('/api/content/testimonials', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    const studentName = sanitizeText(req.body?.studentName, 100);
    const programme = sanitizeText(req.body?.programme, 120);
    const quote = sanitizeText(req.body?.quote, 600);
    const rating = Math.max(1, Math.min(5, Number(req.body?.rating) || 5));
    if (!studentName || !quote) return res.status(400).json({ error: 'Student name and quote required.' });
    const item: Testimonial = {
      id: `test-${Date.now()}`,
      studentName,
      programme,
      quote,
      rating,
      campusName: sanitizeText(req.body?.campusName, 64) || 'Campus A',
    };
    engine.testimonials.unshift(item);
    res.status(201).json({ testimonial: item });
  });

  app.delete('/api/content/testimonials/:id', requireAuth, requireRoles('university_admin', 'system_admin'), (req, res) => {
    engine.testimonials = engine.testimonials.filter((t) => t.id !== req.params.id);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // VITE / STATIC SERVING
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        const htmlPath = path.resolve(process.cwd(), 'index.html');
        let html = fs.readFileSync(htmlPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DUIMS Multi-Tier Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
