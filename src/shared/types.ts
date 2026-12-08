export type UserRole = 'student' | 'lecturer' | 'university_admin' | 'system_admin';

export type ServerStatus = 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'RECOVERING';
export type DatabaseSyncStatus = 'SYNCHRONIZED' | 'PENDING' | 'STALE' | 'OFFLINE';
export type SyncEventStatus = 'Pending' | 'Processing' | 'Synchronized' | 'Failed' | 'Conflict detected';

export interface RoleDefinition {
  id: UserRole;
  name: string;
  description: string;
  permissions: string[];
}

export interface UserAccount {
  id: string;
  uid?: string;
  username: string;
  email: string;
  displayName: string;
  passwordHash?: string; // Never sent to client
  role: UserRole;
  campusId: string;
  linkedEntityId?: string; // studentId or lecturerId
  isActive: boolean;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  uid?: string;
  username: string;
  email: string;
  displayName: string;
  role: UserRole;
  campusId: string;
  linkedEntityId?: string;
  isActive: boolean;
  lastLoginAt: string | null;
  permissions: string[];
}

export interface Campus {
  id: string;
  code: string;
  name: string;
  shortName: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  isPrimaryAuthority?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CampusServer {
  id: string;
  campusId: string;
  campusName: string;
  nodeHostname: string;
  region: string;
  serverStatus: ServerStatus;
  databaseStatus: DatabaseSyncStatus;
  cpuLoadPct: number;
  memoryUsagePct: number;
  baseLatencyMs: number;
  lastHeartbeatAt: string;
  lastSyncAt: string;
  failureDetectedAt: number | null;
  totalUptimeMs: number;
  totalDowntimeMs: number;
  observedStartedAt: number;
  redirectedToCampusId: string | null;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  campusId: string;
  headOfDepartment: string;
}

export interface Programme {
  id: string;
  code: string;
  title: string;
  category: string;
  level: 'Undergraduate' | 'Postgraduate' | 'Diploma & Certificate' | 'Online Learning';
  departmentId: string;
  description: string;
  durationYears: number;
  campusIds: string[];
  tuitionPerSemester: string;
  imageUrl?: string;
  version: number;
  updatedAt: string;
}

export interface StudentRecord {
  id: string;
  studentId: string;
  ownerUid: string;
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: 'Female' | 'Male' | 'Other';
  dateOfBirth: string;
  address: string;
  admissionDate: string;
  programmeId: string;
  programmeTitle?: string;
  departmentId: string;
  campusId: string;
  yearOfStudy: number;
  currentSemester: number;
  status: 'Active' | 'Suspended' | 'Graduated' | 'Deferred';
  version: number;
  lastModifiedByCampus: string;
  createdAt: string;
  updatedAt: string;
}

export interface LecturerRecord {
  id: string;
  lecturerId: string;
  ownerUid: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  departmentId: string;
  specialization: string;
  campusId: string;
  employmentStatus: 'Active' | 'On Leave' | 'Adjunct' | 'Inactive';
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CourseRecord {
  id: string;
  courseCode: string;
  courseName: string;
  description: string;
  departmentId: string;
  programmeId: string;
  creditHours: number;
  academicYear: string;
  semester: number;
  campusId: string;
  lecturerId: string;
  status: 'Active' | 'Archived';
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CourseRegistration {
  id: string;
  studentId: string;
  courseId: string;
  courseCode: string;
  campusId: string;
  academicYear: string;
  semester: number;
  registeredAt: string;
  status: 'Enrolled' | 'Dropped' | 'Completed';
}

export interface Examination {
  id: string;
  examCode: string;
  title: string;
  courseCode: string;
  examType: 'Final Exam' | 'Midterm' | 'Practical' | 'Assignment';
  academicYear: string;
  semester: number;
  campusId: string;
  examDate: string;
  maxMarks: number;
  status: 'Scheduled' | 'Grading' | 'Completed';
}

export interface ExaminationResult {
  id: string;
  resultId: string;
  studentId: string;
  studentName?: string;
  studentUid: string;
  courseCode: string;
  courseName?: string;
  examType: 'Final Exam' | 'Midterm' | 'Practical' | 'Assignment';
  marksObtained: number;
  maxMarks: number;
  grade: string;
  academicYear: string;
  semester: number;
  lecturerId: string;
  campusId: string;
  publicationStatus: 'Draft' | 'Approved' | 'Published';
  version: number;
  lastModifiedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  audience: 'All' | 'Students' | 'Lecturers' | 'Administrators';
  campusId: string; // 'all' or specific campusId
  authorName: string;
  createdAt: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  content: string;
  publishedDate: string;
  campusId: string;
  category: string;
  imageUrl: string;
  isPublished: boolean;
}

export interface UniversityEvent {
  id: string;
  title: string;
  description: string;
  eventDate: string;
  dayNumber: string;
  monthLabel: string;
  timeRange: string;
  location: string;
  campusId: string;
  imageUrl: string;
  registrationsCount: number;
}

export interface Testimonial {
  id: string;
  studentName: string;
  programme: string;
  quote: string;
  rating: number;
  campusName: string;
}

export interface UniversitySettings {
  id: string;
  universityName: string;
  shortBrand: string;
  tagline: string;
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  aboutTitle: string;
  aboutDescription: string;
  contactEmail: string;
  contactPhone: string;
  headquartersAddress: string;
  stats: {
    rankingLabel: string;
    rankingSublabel: string;
    programmesCount: string;
    programmesSublabel: string;
    studentsCount: string;
    studentsSublabel: string;
    employmentRate: string;
    employmentSublabel: string;
  };
  updatedAt: string;
}

export interface GradingRule {
  grade: string;
  minScore: number;
  maxScore: number;
  points: number;
  remark: string;
}

export interface SystemSettings {
  simulationModeNotice: string;
  autoSyncOnCommit: boolean;
  maxFailedLoginAttempts: number;
  lockoutDurationMinutes: number;
  gradingRules: GradingRule[];
}

export interface CampusReplicaSnapshot {
  campusId: string;
  campusName: string;
  lastSyncedAt: string;
  syncLagCount: number;
  students: Record<string, StudentRecord>;
  courses: Record<string, CourseRecord>;
  lecturers: Record<string, LecturerRecord>;
  results: Record<string, ExaminationResult>;
}

export interface SynchronizationEvent {
  id: string;
  idempotencyKey: string;
  sourceCampus: string;
  destinationCampus: string;
  recordType: 'student' | 'course' | 'lecturer' | 'examination_result';
  recordId: string;
  previousVersion: number;
  currentVersion: number;
  payload: Record<string, unknown>;
  status: SyncEventStatus;
  retryCount: number;
  errorDetails: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface SynchronizationLog {
  id: string;
  eventId: string;
  sourceCampus: string;
  destinationCampus: string;
  recordType: string;
  recordId: string;
  version: number;
  latencyMs: number;
  outcome: 'SUCCESS' | 'QUEUED' | 'FAILED' | 'SKIPPED_DUPLICATE';
  message: string;
  timestamp: string;
}

export interface RecordConflict {
  id: string;
  recordType: 'student' | 'course' | 'lecturer' | 'examination_result';
  recordId: string;
  sourceCampus: string;
  expectedVersion: number;
  actualVersion: number;
  attemptedBy: string;
  attemptedChanges: Record<string, unknown>;
  authoritativeSnapshot: Record<string, unknown>;
  status: 'Open' | 'Resolved - Retried' | 'Dismissed';
  message: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  campusId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: 'SUCCESS' | 'DENIED' | 'CONFLICT' | 'ERROR';
  details: string;
  timestamp: string;
}

export interface ServerHealthLog {
  id: string;
  campusId: string;
  eventType: 'HEARTBEAT' | 'FAILURE_SIMULATED' | 'FAILOVER_REDIRECT' | 'RECOVERY_STARTED' | 'RECOVERY_COMPLETED';
  status: ServerStatus;
  recoveryTimeMs: number | null;
  details: string;
  timestamp: string;
}

export interface BackupLog {
  id: string;
  initiatedBy: string;
  backupType: 'Manual Snapshot' | 'Pre-Recovery Checkpoint';
  status: 'Completed' | 'Restored';
  checksumSha256: string;
  recordCount: number;
  sizeBytes: number;
  notes: string;
  createdAt: string;
  snapshotData?: string;
}

export interface NotificationItem {
  id: string;
  userId: string; // 'all' or role or user id
  title: string;
  message: string;
  category: 'sync' | 'academic' | 'security' | 'system';
  isRead: boolean;
  createdAt: string;
}

export interface LoginHistoryEntry {
  id: string;
  email: string;
  role: string;
  campusId: string;
  outcome: 'SUCCESS' | 'FAILED_INVALID_CREDENTIALS' | 'FAILED_LOCKED' | 'GOOGLE_SSO';
  ipAddress: string;
  timestamp: string;
}

export interface PerformanceOperationMetric {
  id: string;
  operation: 'login' | 'search_student' | 'retrieve_results' | 'update_student' | 'retrieve_courses' | 'sync_operation';
  campusId: string;
  responseTimeMs: number;
  networkLatencyMs: number;
  success: boolean;
  timestamp: string;
}

export interface AdmissionApplication {
  id: string;
  applicantName: string;
  email: string;
  phone: string;
  programmeId: string;
  preferredCampusId: string;
  highSchoolOrPriorDegree: string;
  statement: string;
  status: 'Submitted' | 'Under Review' | 'Accepted';
  submittedAt: string;
}
