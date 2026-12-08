import crypto from 'crypto';
import { createInitialSeedState } from './seedData.ts';
import { sha256Hex } from './security.ts';
import type {
  AdmissionApplication,
  Announcement,
  AuditLog,
  BackupLog,
  Campus,
  CampusReplicaSnapshot,
  CampusServer,
  CourseRecord,
  CourseRegistration,
  Department,
  Examination,
  ExaminationResult,
  LecturerRecord,
  LoginHistoryEntry,
  NewsArticle,
  NotificationItem,
  PerformanceOperationMetric,
  Programme,
  RecordConflict,
  ServerHealthLog,
  StudentRecord,
  SynchronizationEvent,
  SynchronizationLog,
  SystemSettings,
  Testimonial,
  UniversityEvent,
  UniversitySettings,
  UserAccount,
} from '../shared/types.ts';

export interface RecordHistoryEntry {
  id: string;
  recordType: 'student' | 'course' | 'lecturer' | 'examination_result';
  recordId: string;
  version: number;
  changedBy: string;
  campusId: string;
  summary: string;
  snapshot: Record<string, unknown>;
  timestamp: string;
}

class DistributedEngine {
  universitySettings!: UniversitySettings;
  campuses: Campus[] = [];
  campusServers: CampusServer[] = [];
  departments: Department[] = [];
  programmes: Programme[] = [];
  users: UserAccount[] = [];
  students: StudentRecord[] = [];
  lecturers: LecturerRecord[] = [];
  courses: CourseRecord[] = [];
  registrations: CourseRegistration[] = [];
  examinations: Examination[] = [];
  results: ExaminationResult[] = [];
  announcements: Announcement[] = [];
  news: NewsArticle[] = [];
  events: UniversityEvent[] = [];
  testimonials: Testimonial[] = [];
  systemSettings!: SystemSettings;
  auditLogs: AuditLog[] = [];
  notifications: NotificationItem[] = [];
  backupLogs: BackupLog[] = [];

  // Distributed simulation state
  replicas: Record<string, CampusReplicaSnapshot> = {};
  syncEvents: SynchronizationEvent[] = [];
  syncLogs: SynchronizationLog[] = [];
  conflicts: RecordConflict[] = [];
  healthLogs: ServerHealthLog[] = [];
  loginHistory: LoginHistoryEntry[] = [];
  applications: AdmissionApplication[] = [];
  recordHistory: RecordHistoryEntry[] = [];
  performanceMetrics: PerformanceOperationMetric[] = [];
  processedRequestsCount = 0;
  metricsStartedAt = Date.now();

  constructor() {
    this.resetToSeed();
  }

  resetToSeed() {
    const seed = createInitialSeedState();
    this.universitySettings = seed.universitySettings;
    this.campuses = seed.campuses;
    this.campusServers = seed.campusServers;
    this.departments = seed.departments;
    this.programmes = seed.programmes;
    this.users = seed.users;
    this.students = seed.students;
    this.lecturers = seed.lecturers;
    this.courses = seed.courses;
    this.registrations = seed.registrations;
    this.examinations = seed.examinations;
    this.results = seed.results;
    this.announcements = seed.announcements;
    this.news = seed.news;
    this.events = seed.events;
    this.testimonials = seed.testimonials;
    this.systemSettings = seed.systemSettings;
    this.auditLogs = seed.auditLogs;
    this.notifications = seed.notifications;
    this.backupLogs = seed.backupLogs;

    this.syncEvents = [];
    this.syncLogs = [];
    this.conflicts = [];
    this.healthLogs = [];
    this.loginHistory = [];
    this.applications = [];
    this.recordHistory = [];
    this.performanceMetrics = [];
    this.processedRequestsCount = 0;
    this.metricsStartedAt = Date.now();

    // Initialize three independent logical campus replicas
    this.replicas = {};
    for (const campus of this.campuses) {
      this.replicas[campus.id] = {
        campusId: campus.id,
        campusName: campus.name,
        lastSyncedAt: new Date().toISOString(),
        syncLagCount: 0,
        students: Object.fromEntries(this.students.map((s) => [s.id, structuredClone(s)])),
        courses: Object.fromEntries(this.courses.map((c) => [c.id, structuredClone(c)])),
        lecturers: Object.fromEntries(this.lecturers.map((l) => [l.id, structuredClone(l)])),
        results: Object.fromEntries(this.results.map((r) => [r.id, structuredClone(r)])),
      };
    }

    // Seed initial history entries
    for (const stu of this.students) {
      this.recordHistory.push({
        id: `hist-${stu.id}-v${stu.version}`,
        recordType: 'student',
        recordId: stu.id,
        version: stu.version,
        changedBy: 'System Seed',
        campusId: stu.campusId,
        summary: `Baseline authoritative record at version ${stu.version}`,
        snapshot: structuredClone(stu) as unknown as Record<string, unknown>,
        timestamp: stu.updatedAt,
      });
    }
  }

  recordPerformance(
    operation: PerformanceOperationMetric['operation'],
    campusId: string,
    responseTimeMs: number,
    success: boolean,
  ) {
    if (success) this.processedRequestsCount += 1;
    const server = this.campusServers.find((s) => s.campusId === campusId) || this.campusServers[0];
    const networkLatencyMs = server
      ? server.serverStatus === 'ONLINE'
        ? Number((server.baseLatencyMs + (responseTimeMs * 0.15)).toFixed(2))
        : 0
      : 15;

    this.performanceMetrics.unshift({
      id: `perf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      operation,
      campusId,
      responseTimeMs: Number(responseTimeMs.toFixed(2)),
      networkLatencyMs,
      success,
      timestamp: new Date().toISOString(),
    });
    if (this.performanceMetrics.length > 250) {
      this.performanceMetrics.length = 250;
    }
  }

  addAudit(entry: Omit<AuditLog, 'id' | 'timestamp'>) {
    this.auditLogs.unshift({
      ...entry,
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    });
    if (this.auditLogs.length > 300) this.auditLogs.length = 300;
  }

  addNotification(entry: Omit<NotificationItem, 'id' | 'createdAt' | 'isRead'>) {
    this.notifications.unshift({
      ...entry,
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    if (this.notifications.length > 100) this.notifications.length = 100;
  }

  // Read with automatic failover if requested campus is OFFLINE
  resolveReadNode(requestedCampusId: string): {
    effectiveCampusId: string;
    redirected: boolean;
    requestedServer: CampusServer | undefined;
    replica: CampusReplicaSnapshot;
  } {
    const requestedServer = this.campusServers.find((s) => s.campusId === requestedCampusId);
    if (!requestedServer || requestedServer.serverStatus === 'ONLINE') {
      const targetId = requestedServer ? requestedServer.campusId : 'campus-a';
      return {
        effectiveCampusId: targetId,
        redirected: false,
        requestedServer,
        replica: this.replicas[targetId] || Object.values(this.replicas)[0],
      };
    }

    const healthy = this.campusServers.find((s) => s.serverStatus === 'ONLINE');
    const fallbackId = healthy ? healthy.campusId : 'campus-a';
    return {
      effectiveCampusId: fallbackId,
      redirected: true,
      requestedServer,
      replica: this.replicas[fallbackId],
    };
  }

  // Enqueue idempotent synchronization events to all peer campuses (or all campuses)
  enqueueAndDispatchSync(params: {
    sourceCampus: string;
    recordType: SynchronizationEvent['recordType'];
    recordId: string;
    previousVersion: number;
    currentVersion: number;
    payload: Record<string, unknown>;
  }): SynchronizationEvent[] {
    const createdEvents: SynchronizationEvent[] = [];
    const now = new Date().toISOString();

    for (const campus of this.campuses) {
      const idempotencyKey = `${params.recordType}:${params.recordId}:v${params.currentVersion}:${campus.id}`;
      const existing = this.syncEvents.find((e) => e.idempotencyKey === idempotencyKey);
      if (existing) {
        this.syncLogs.unshift({
          id: `slog-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          eventId: existing.id,
          sourceCampus: params.sourceCampus,
          destinationCampus: campus.id,
          recordType: params.recordType,
          recordId: params.recordId,
          version: params.currentVersion,
          latencyMs: 0,
          outcome: 'SKIPPED_DUPLICATE',
          message: `Idempotency guard prevented duplicate replication (${idempotencyKey}).`,
          timestamp: now,
        });
        continue;
      }

      const event: SynchronizationEvent = {
        id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        idempotencyKey,
        sourceCampus: params.sourceCampus,
        destinationCampus: campus.id,
        recordType: params.recordType,
        recordId: params.recordId,
        previousVersion: params.previousVersion,
        currentVersion: params.currentVersion,
        payload: structuredClone(params.payload),
        status: 'Pending',
        retryCount: 0,
        errorDetails: null,
        createdAt: now,
        processedAt: null,
      };
      this.syncEvents.unshift(event);
      createdEvents.push(event);

      if (this.systemSettings.autoSyncOnCommit) {
        this.deliverSingleEvent(event);
      }
    }

    this.recomputeReplicaLag();
    return createdEvents;
  }

  deliverSingleEvent(event: SynchronizationEvent): boolean {
    const start = performance.now();
    const targetServer = this.campusServers.find((s) => s.campusId === event.destinationCampus);
    const targetReplica = this.replicas[event.destinationCampus];

    if (!targetServer || !targetReplica || targetServer.serverStatus === 'OFFLINE') {
      event.status = 'Failed';
      event.retryCount += 1;
      event.errorDetails = `Destination node ${event.destinationCampus} is OFFLINE. Update safely queued in outbox for recovery.`;
      const latency = Number((performance.now() - start).toFixed(2));
      this.syncLogs.unshift({
        id: `slog-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        eventId: event.id,
        sourceCampus: event.sourceCampus,
        destinationCampus: event.destinationCampus,
        recordType: event.recordType,
        recordId: event.recordId,
        version: event.currentVersion,
        latencyMs: latency,
        outcome: 'QUEUED',
        message: event.errorDetails,
        timestamp: new Date().toISOString(),
      });
      return false;
    }

    event.status = 'Processing';
    // Version guard: never overwrite newer data on replica with stale event!
    let existingInReplica: { version?: number } | undefined;
    if (event.recordType === 'student') existingInReplica = targetReplica.students[event.recordId];
    if (event.recordType === 'course') existingInReplica = targetReplica.courses[event.recordId];
    if (event.recordType === 'lecturer') existingInReplica = targetReplica.lecturers[event.recordId];
    if (event.recordType === 'examination_result') existingInReplica = targetReplica.results[event.recordId];

    if (existingInReplica && typeof existingInReplica.version === 'number' && existingInReplica.version > event.currentVersion) {
      event.status = 'Conflict detected';
      event.errorDetails = `Replica already holds newer version v${existingInReplica.version}; skipped stale v${event.currentVersion}.`;
      return false;
    }

    const cloned = structuredClone(event.payload);
    if (event.recordType === 'student') targetReplica.students[event.recordId] = cloned as unknown as StudentRecord;
    if (event.recordType === 'course') targetReplica.courses[event.recordId] = cloned as unknown as CourseRecord;
    if (event.recordType === 'lecturer') targetReplica.lecturers[event.recordId] = cloned as unknown as LecturerRecord;
    if (event.recordType === 'examination_result') targetReplica.results[event.recordId] = cloned as unknown as ExaminationResult;

    const now = new Date().toISOString();
    targetReplica.lastSyncedAt = now;
    targetServer.lastSyncAt = now;
    targetServer.databaseStatus = 'SYNCHRONIZED';
    event.status = 'Synchronized';
    event.errorDetails = null;
    event.processedAt = now;

    const elapsedMs = Number((performance.now() - start + targetServer.baseLatencyMs * 0.2).toFixed(2));
    this.syncLogs.unshift({
      id: `slog-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      eventId: event.id,
      sourceCampus: event.sourceCampus,
      destinationCampus: event.destinationCampus,
      recordType: event.recordType,
      recordId: event.recordId,
      version: event.currentVersion,
      latencyMs: elapsedMs,
      outcome: 'SUCCESS',
      message: `Replicated ${event.recordType} (${event.recordId}) v${event.currentVersion} to ${event.destinationCampus}.`,
      timestamp: now,
    });
    if (this.syncLogs.length > 300) this.syncLogs.length = 300;
    return true;
  }

  recomputeReplicaLag() {
    for (const server of this.campusServers) {
      const pending = this.syncEvents.filter(
        (e) => e.destinationCampus === server.campusId && (e.status === 'Pending' || e.status === 'Failed'),
      ).length;
      const replica = this.replicas[server.campusId];
      if (replica) replica.syncLagCount = pending;
      if (server.serverStatus === 'OFFLINE') {
        server.databaseStatus = 'OFFLINE';
      } else if (pending > 0) {
        server.databaseStatus = 'PENDING';
      } else {
        server.databaseStatus = 'SYNCHRONIZED';
      }
    }
  }

  processPendingSyncEvents(campusFilter?: string): { processed: number; succeeded: number; failed: number } {
    const targets = this.syncEvents
      .filter(
        (e) =>
          (e.status === 'Pending' || e.status === 'Failed') &&
          (!campusFilter || e.destinationCampus === campusFilter),
      )
      .slice()
      .reverse(); // Process oldest first to preserve monotonic version order

    let succeeded = 0;
    let failed = 0;
    for (const ev of targets) {
      const ok = this.deliverSingleEvent(ev);
      if (ok) succeeded++;
      else failed++;
    }
    this.recomputeReplicaLag();
    return { processed: targets.length, succeeded, failed };
  }

  simulateCampusFailure(campusId: string, actorEmail: string): CampusServer | null {
    const server = this.campusServers.find((s) => s.campusId === campusId);
    if (!server) return null;
    if (server.serverStatus === 'OFFLINE') return server;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    // Update accumulated uptime before switching offline
    const healthyPeer = this.campusServers.find((s) => s.campusId !== campusId && s.serverStatus === 'ONLINE');

    server.serverStatus = 'OFFLINE';
    server.databaseStatus = 'OFFLINE';
    server.failureDetectedAt = nowMs;
    server.redirectedToCampusId = healthyPeer ? healthyPeer.campusId : null;

    this.healthLogs.unshift({
      id: `hlth-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      campusId,
      eventType: 'FAILURE_SIMULATED',
      status: 'OFFLINE',
      recoveryTimeMs: null,
      details: `Simulated outage on ${server.campusName}. Read traffic redirected to ${healthyPeer ? healthyPeer.campusName : 'central authority'}; writes queued.`,
      timestamp: nowIso,
    });

    this.addAudit({
      actorId: 'system',
      actorEmail,
      actorRole: 'system_admin',
      campusId,
      action: 'SIMULATE_CAMPUS_FAILURE',
      resourceType: 'campus_server',
      resourceId: server.id,
      outcome: 'SUCCESS',
      details: `Simulated server failure on ${campusId}. Failover target: ${server.redirectedToCampusId || 'central'}.`,
    });

    this.addNotification({
      userId: 'all',
      title: `${server.campusName} Node Offline (Simulated)`,
      message: `Requests automatically redirected to ${healthyPeer ? healthyPeer.campusName : 'primary node'}. Pending updates are queued.`,
      category: 'system',
    });

    this.recomputeReplicaLag();
    return server;
  }

  restoreCampusServer(campusId: string, actorEmail: string): {
    server: CampusServer;
    recoveryTimeMs: number;
    syncResult: { processed: number; succeeded: number; failed: number };
  } | null {
    const server = this.campusServers.find((s) => s.campusId === campusId);
    if (!server) return null;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const failureAt = server.failureDetectedAt ?? nowMs - 1200;
    const downtimeMs = Math.max(250, nowMs - failureAt);

    server.serverStatus = 'RECOVERING';
    server.redirectedToCampusId = null;
    server.lastHeartbeatAt = nowIso;

    this.healthLogs.unshift({
      id: `hlth-${nowMs}-start`,
      campusId,
      eventType: 'RECOVERY_STARTED',
      status: 'RECOVERING',
      recoveryTimeMs: null,
      details: `Detected ${server.campusName} online. Replaying missed synchronization events and verifying record versions.`,
      timestamp: nowIso,
    });

    // Bring node online and replay missed events in chronological order
    server.serverStatus = 'ONLINE';
    const syncResult = this.processPendingSyncEvents(campusId);

    // Ensure full replica consistency for any records modified without pending events
    const replica = this.replicas[campusId];
    if (replica) {
      for (const stu of this.students) {
        const repStu = replica.students[stu.id];
        if (!repStu || repStu.version < stu.version) {
          replica.students[stu.id] = structuredClone(stu);
        }
      }
      for (const crs of this.courses) {
        const repCrs = replica.courses[crs.id];
        if (!repCrs || repCrs.version < crs.version) {
          replica.courses[crs.id] = structuredClone(crs);
        }
      }
      for (const lec of this.lecturers) {
        const repLec = replica.lecturers[lec.id];
        if (!repLec || repLec.version < lec.version) {
          replica.lecturers[lec.id] = structuredClone(lec);
        }
      }
      for (const res of this.results) {
        const repRes = replica.results[res.id];
        if (!repRes || repRes.version < res.version) {
          replica.results[res.id] = structuredClone(res);
        }
      }
      replica.lastSyncedAt = new Date().toISOString();
      replica.syncLagCount = 0;
    }

    const completedMs = Date.now();
    const recoveryTimeMs = Math.max(12, completedMs - failureAt);
    server.totalDowntimeMs += downtimeMs;
    server.failureDetectedAt = null;
    server.databaseStatus = 'SYNCHRONIZED';
    server.lastSyncAt = new Date(completedMs).toISOString();

    this.healthLogs.unshift({
      id: `hlth-${completedMs}-done`,
      campusId,
      eventType: 'RECOVERY_COMPLETED',
      status: 'ONLINE',
      recoveryTimeMs,
      details: `Restored ${server.campusName}. Synchronized ${syncResult.succeeded} missed events. Recovery time: ${recoveryTimeMs} ms.`,
      timestamp: new Date(completedMs).toISOString(),
    });

    this.addAudit({
      actorId: 'system',
      actorEmail,
      actorRole: 'system_admin',
      campusId,
      action: 'RESTORE_CAMPUS_SERVER',
      resourceType: 'campus_server',
      resourceId: server.id,
      outcome: 'SUCCESS',
      details: `Restored ${campusId} after ${recoveryTimeMs}ms. Replayed ${syncResult.succeeded} missed sync events.`,
    });

    this.addNotification({
      userId: 'all',
      title: `${server.campusName} Restored`,
      message: `Node recovered in ${recoveryTimeMs} ms and synchronized ${syncResult.succeeded} missed updates.`,
      category: 'sync',
    });

    this.recomputeReplicaLag();
    return { server, recoveryTimeMs, syncResult };
  }

  // Optimistic Concurrency Control update for student records
  updateStudentWithOCC(params: {
    id: string;
    expectedVersion: number;
    sourceCampus: string;
    actorEmail: string;
    actorRole: string;
    updates: Partial<StudentRecord>;
  }): { ok: true; student: StudentRecord } | { ok: false; status: number; message: string; conflict?: RecordConflict; latest?: StudentRecord } {
    const idx = this.students.findIndex((s) => s.id === params.id || s.studentId === params.id);
    if (idx === -1) {
      return { ok: false, status: 404, message: 'Student record not found.' };
    }
    const current = this.students[idx];

    if (params.expectedVersion !== current.version) {
      const conflict: RecordConflict = {
        id: `conf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        recordType: 'student',
        recordId: current.id,
        sourceCampus: params.sourceCampus,
        expectedVersion: params.expectedVersion,
        actualVersion: current.version,
        attemptedBy: params.actorEmail,
        attemptedChanges: params.updates as Record<string, unknown>,
        authoritativeSnapshot: structuredClone(current) as unknown as Record<string, unknown>,
        status: 'Open',
        message: 'This record has been modified by another campus. Please refresh and review the latest information before submitting your changes.',
        createdAt: new Date().toISOString(),
        resolvedAt: null,
      };
      this.conflicts.unshift(conflict);
      this.addAudit({
        actorId: 'occ-guard',
        actorEmail: params.actorEmail,
        actorRole: params.actorRole,
        campusId: params.sourceCampus,
        action: 'OCC_CONFLICT_REJECTED',
        resourceType: 'student',
        resourceId: current.studentId,
        outcome: 'CONFLICT',
        details: `Stale write rejected: expected v${params.expectedVersion}, authoritative v${current.version} from ${params.sourceCampus}.`,
      });
      return {
        ok: false,
        status: 409,
        message: conflict.message,
        conflict,
        latest: current,
      };
    }

    const prevVersion = current.version;
    const nextVersion = prevVersion + 1;
    const now = new Date().toISOString();
    const prog = this.programmes.find((p) => p.id === (params.updates.programmeId || current.programmeId));

    const updated: StudentRecord = {
      ...current,
      ...params.updates,
      id: current.id,
      studentId: current.studentId,
      ownerUid: current.ownerUid,
      createdAt: current.createdAt,
      programmeTitle: prog ? prog.title : current.programmeTitle,
      version: nextVersion,
      lastModifiedByCampus: params.sourceCampus,
      updatedAt: now,
    };

    this.students[idx] = updated;
    this.recordHistory.unshift({
      id: `hist-${updated.id}-v${nextVersion}`,
      recordType: 'student',
      recordId: updated.id,
      version: nextVersion,
      changedBy: params.actorEmail,
      campusId: params.sourceCampus,
      summary: `Updated from v${prevVersion} to v${nextVersion} at ${params.sourceCampus}`,
      snapshot: structuredClone(updated) as unknown as Record<string, unknown>,
      timestamp: now,
    });

    this.addAudit({
      actorId: 'auth',
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      campusId: params.sourceCampus,
      action: 'UPDATE_STUDENT',
      resourceType: 'student',
      resourceId: updated.studentId,
      outcome: 'SUCCESS',
      details: `Updated student ${updated.studentId} (${updated.firstName} ${updated.lastName}) from v${prevVersion} to v${nextVersion}.`,
    });

    this.enqueueAndDispatchSync({
      sourceCampus: params.sourceCampus,
      recordType: 'student',
      recordId: updated.id,
      previousVersion: prevVersion,
      currentVersion: nextVersion,
      payload: updated as unknown as Record<string, unknown>,
    });

    return { ok: true, student: updated };
  }

  calculateGrade(marks: number, maxMarks: number): string {
    const pct = maxMarks > 0 ? (marks / maxMarks) * 100 : 0;
    const rule = this.systemSettings.gradingRules.find((r) => pct >= r.minScore && pct <= r.maxScore);
    return rule ? rule.grade : 'F';
  }

  createBackup(initiatedBy: string, notes = 'Manual administrative snapshot'): BackupLog {
    const payloadObj = {
      exportedAt: new Date().toISOString(),
      universitySettings: this.universitySettings,
      campuses: this.campuses,
      departments: this.departments,
      programmes: this.programmes,
      students: this.students,
      lecturers: this.lecturers,
      courses: this.courses,
      registrations: this.registrations,
      examinations: this.examinations,
      results: this.results,
      announcements: this.announcements,
      news: this.news,
      events: this.events,
      testimonials: this.testimonials,
    };
    const serialized = JSON.stringify(payloadObj, null, 2);
    const recordCount =
      this.students.length +
      this.courses.length +
      this.lecturers.length +
      this.results.length +
      this.registrations.length;
    const backup: BackupLog = {
      id: `bkp-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      initiatedBy,
      backupType: 'Manual Snapshot',
      status: 'Completed',
      checksumSha256: sha256Hex(serialized),
      recordCount,
      sizeBytes: Buffer.byteLength(serialized, 'utf8'),
      notes,
      createdAt: new Date().toISOString(),
      snapshotData: serialized,
    };
    this.backupLogs.unshift(backup);
    this.addAudit({
      actorId: 'backup',
      actorEmail: initiatedBy,
      actorRole: 'system_admin',
      campusId: 'campus-a',
      action: 'CREATE_BACKUP',
      resourceType: 'database_snapshot',
      resourceId: backup.id,
      outcome: 'SUCCESS',
      details: `Created snapshot ${backup.id} (${recordCount} records, ${backup.sizeBytes} bytes).`,
    });
    return backup;
  }

  restoreBackup(backupId: string, initiatedBy: string): BackupLog | null {
    const backup = this.backupLogs.find((b) => b.id === backupId);
    if (!backup || !backup.snapshotData) return null;

    const parsed = JSON.parse(backup.snapshotData);
    if (parsed.students) this.students = parsed.students;
    if (parsed.courses) this.courses = parsed.courses;
    if (parsed.lecturers) this.lecturers = parsed.lecturers;
    if (parsed.results) this.results = parsed.results;
    if (parsed.registrations) this.registrations = parsed.registrations;
    if (parsed.programmes) this.programmes = parsed.programmes;

    // Re-sync all online replicas
    for (const campus of this.campuses) {
      if (this.replicas[campus.id]) {
        this.replicas[campus.id].students = Object.fromEntries(this.students.map((s) => [s.id, structuredClone(s)]));
        this.replicas[campus.id].courses = Object.fromEntries(this.courses.map((c) => [c.id, structuredClone(c)]));
        this.replicas[campus.id].lecturers = Object.fromEntries(this.lecturers.map((l) => [l.id, structuredClone(l)]));
        this.replicas[campus.id].results = Object.fromEntries(this.results.map((r) => [r.id, structuredClone(r)]));
        this.replicas[campus.id].lastSyncedAt = new Date().toISOString();
      }
    }

    backup.status = 'Restored';
    this.addAudit({
      actorId: 'backup',
      actorEmail: initiatedBy,
      actorRole: 'system_admin',
      campusId: 'campus-a',
      action: 'RESTORE_BACKUP',
      resourceType: 'database_snapshot',
      resourceId: backup.id,
      outcome: 'SUCCESS',
      details: `Restored database state from snapshot ${backup.id}.`,
    });
    return backup;
  }

  getPerformanceSummary() {
    const now = Date.now();
    const totalObservedMs = Math.max(1000, now - this.metricsStartedAt);
    const totalObservedSeconds = totalObservedMs / 1000;
    const throughputPerSec = Number((this.processedRequestsCount / totalObservedSeconds).toFixed(3));

    const campusMetrics = this.campusServers.map((srv) => {
      const activeDowntime = srv.failureDetectedAt ? now - srv.failureDetectedAt : 0;
      const totalDown = srv.totalDowntimeMs + activeDowntime;
      const totalObs = Math.max(1, now - srv.observedStartedAt);
      const totalUp = Math.max(0, totalObs - totalDown);
      const availabilityPct = Number(((totalUp / totalObs) * 100).toFixed(4));

      const ops = this.performanceMetrics.filter((m) => m.campusId === srv.campusId);
      const avgResponseMs =
        ops.length > 0
          ? Number((ops.reduce((acc, m) => acc + m.responseTimeMs, 0) / ops.length).toFixed(2))
          : srv.baseLatencyMs;
      const avgLatencyMs =
        ops.length > 0
          ? Number((ops.reduce((acc, m) => acc + m.networkLatencyMs, 0) / ops.length).toFixed(2))
          : srv.baseLatencyMs;

      return {
        campusId: srv.campusId,
        campusName: srv.campusName,
        serverStatus: srv.serverStatus,
        availabilityPct,
        avgResponseMs,
        avgLatencyMs,
        measuredOpsCount: ops.length,
      };
    });

    const overallAvailabilityPct =
      campusMetrics.length > 0
        ? Number((campusMetrics.reduce((a, c) => a + c.availabilityPct, 0) / campusMetrics.length).toFixed(4))
        : 100;

    const operationTypes: PerformanceOperationMetric['operation'][] = [
      'login',
      'search_student',
      'retrieve_results',
      'update_student',
      'retrieve_courses',
      'sync_operation',
    ];
    const operationBreakdown = operationTypes.map((op) => {
      const items = this.performanceMetrics.filter((m) => m.operation === op);
      const avgMs = items.length ? Number((items.reduce((s, i) => s + i.responseTimeMs, 0) / items.length).toFixed(2)) : 0;
      const maxMs = items.length ? Math.max(...items.map((i) => i.responseTimeMs)) : 0;
      return {
        operation: op,
        count: items.length,
        avgResponseMs: avgMs,
        maxResponseMs: Number(maxMs.toFixed(2)),
      };
    });

    const recentRecoveries = this.healthLogs.filter(
      (l) => l.eventType === 'RECOVERY_COMPLETED' || l.eventType === 'FAILURE_SIMULATED',
    );

    return {
      overallAvailabilityPct,
      throughputPerSec,
      totalProcessedRequests: this.processedRequestsCount,
      observationWindowSeconds: Math.round(totalObservedSeconds),
      campusMetrics,
      operationBreakdown,
      recentMeasurements: this.performanceMetrics.slice(0, 30),
      recentRecoveries: recentRecoveries.slice(0, 15),
    };
  }
}

export const engine = new DistributedEngine();
