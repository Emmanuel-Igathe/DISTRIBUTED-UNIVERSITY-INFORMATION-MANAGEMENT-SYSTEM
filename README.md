# Antixor University — Distributed University Information Management System (DUIMS)

A full-stack **Distributed University Information Management System (DUIMS)** combining a public-facing university website with role-based campus portals, multi-campus data replication simulation, Optimistic Concurrency Control (OCC), campus failure/recovery simulation, RBAC security enforcement, and live distributed performance telemetry.

---

## 1. Architecture Overview

### Multi-Tier Client-Server Topology
- **Presentation Tier (React 19 + Vite + Tailwind CSS v4)**:
  - **Public University Website** (`/`, `/programs`, `/admissions`, `/campuses`, `/about`, `/news`, `/events`, `/contact`, `/login`): Prospective student portal modeled on a clean green-and-slate university design system with live programme filtering, virtual campus tour modal, admission application submission, and campus directory.
  - **Authenticated Campus Portals**:
    - **Student Portal** (`/portal/student`): Profile, course registration, timetable, published examination results & GPA transcript, fee summary, and notifications.
    - **Lecturer Portal** (`/portal/lecturer`): Assigned courses, student rosters, draft/finalized examination marks entry with server-side validation, and course materials.
    - **University Admin Portal** (`/portal/admin`): Student CRUD, course & lecturer management, results approval & publication workflow, admissions intake review, and public website CMS.
    - **System Admin & Distributed Monitor** (`/portal/system`): Campus node status (`Campus A`, `Campus B`, `Campus C`), outbox synchronization queue, OCC conflict simulator & resolver, server failure/failover & recovery triggers, RBAC audit logs, JSON backup/restore, and Recharts performance metrics.
- **Application & Distributed Engine Tier (`server.ts` + `src/server/distributedEngine.ts`)**:
  - Express REST API running on port `3000` with Vite middleware in development.
  - Simulates three geographically separated logical campus nodes (`campus-a` Nairobi Main Campus, `campus-b` Mombasa Coastal Campus, `campus-c` Kisumu Innovation Campus), each maintaining its own isolated logical replica map alongside the authoritative central store.
  - **Cloud Persistence**: Firebase Firestore (`firebase-applet-config.json`) + Google SSO client-side authentication (verified server-side via Google Identity Toolkit) alongside local HMAC-SHA256 bearer sessions with `scrypt` password hashing.
  - > **Simulation Transparency**: Campus A, Campus B, and Campus C are simulated logical campus server nodes within the Node/Express distributed engine for educational and operational modeling of multi-campus replication, OCC conflicts, and failover/recovery.

---

## 2. Distributed Features & Security Safeguards

- **Optimistic Concurrency Control (OCC)**:
  - Every mutable record (`students`, `courses`, `examination_results`, `registrations`, `admissions`) maintains a monotonically increasing `version` integer.
  - Updates require `expectedVersion`. Concurrent writes carrying a stale version are rejected with HTTP `409 Conflict` (`"Concurrency conflict detected: This record was updated by another campus. Please reload the latest version and try again."`), logged in `record_conflicts`, and offered an interactive Conflict Resolution modal (Refresh & Retry / Overwrite).
- **Idempotent Outbox Synchronization**:
  - Every campus mutation emits a versioned `SyncEvent` with a deterministic `idempotencyKey`. Healthy remote replicas apply updates immediately; offline replicas retain `Failed`/`Pending` events in the outbox.
- **Server Failure, Failover & Recovery**:
  - System Admins can fail any campus node (`POST /api/system/nodes/:campusId/fail`). Read requests targeting an offline node automatically fail over to a healthy replica (`failoverRedirected: true`). Restoring a node replays all missed outbox events, restores replica parity, and records `recoveryTimeMs`.
- **RBAC & Security**:
  - Passwords hashed with Node `crypto.scrypt` + per-user salt (`timingSafeEqual`).
  - Session tokens are signed HMAC-SHA256 Bearer tokens held strictly in React memory (never stored in `localStorage` or `sessionStorage`).
  - Rate-limiting & progressive failed-login lockout.
  - Strict role and resource-ownership enforcement (students cannot access another student's results; unauthorized probes return HTTP `403` and write `UNAUTHORIZED_RESULTS_ACCESS` entries to `audit_logs`).
  - Firestore security enforced via `firestore.rules` (Eight Pillars hardened rules).

---

## 3. Database Schema & Entities

Defined in `firebase-blueprint.json` and `src/shared/types.ts`:

| Collection / Store | Description | Key Fields |
|---|---|---|
| `university_settings` | Public homepage copy, hero stats, contact info | `universityName`, `heroTitle`, `contactEmail` |
| `users` | Authenticated accounts & role bindings | `uid`, `email`, `role`, `campusId`, `isActive` |
| `campuses` | Campus node metadata & online/sync status | `code`, `name`, `serverStatus`, `databaseStatus`, `version` |
| `programmes` | Academic degree & diploma programmes | `code`, `title`, `level`, `durationYears`, `campusIds`, `version` |
| `students` | Student records with OCC version | `studentId`, `ownerUid`, `programmeId`, `campusId`, `status`, `version` |
| `courses` | Replicated academic courses | `courseCode`, `courseName`, `creditHours`, `lecturerId`, `campusId`, `version` |
| `registrations` | Student course enrollments | `studentId`, `courseCode`, `semester`, `status`, `version` |
| `examination_results` | Controlled marks & grade publication | `resultId`, `studentId`, `courseCode`, `marksObtained`, `grade`, `publicationStatus`, `version` |
| `synchronization_events` | Durable outbox replication queue | `idempotencyKey`, `sourceCampus`, `destinationCampus`, `recordId`, `currentVersion`, `status` |
| `record_conflicts` | OCC conflict audit & resolution history | `recordType`, `recordId`, `expectedVersion`, `actualVersion`, `resolved` |
| `audit_logs` | RBAC denials, auth events, failover & admin actions | `actorEmail`, `action`, `outcome`, `campusId`, `createdAt` |
| `admissions`, `news`, `events`, `testimonials` | Admissions queue & public website CMS content | `status`, `isPublished`, `eventDate` |

---

## 4. Environment Variables

Configure runtime secrets in AI Studio Secrets or `.env` (see `.env.example`):

- `GEMINI_API_KEY` — Gemini API key (optional / runtime injected).
- `APP_URL` — Public application URL.
- `SESSION_SECRET` *(optional)* — HMAC signing secret for server-issued sessions; falls back to an ephemeral 32-byte cryptographically random secret on startup if unset.

---

## 5. Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start full-stack Express + Vite server on port 3000
npm run dev

# 3. Typecheck and production build
npm run lint
npm run build

# 4. Run production server
npm start
```

Open `http://localhost:3000` in your browser.

---

## 6. Demo Accounts

Use the quick-fill role buttons on `/login` or sign in with Google SSO:

| Role | Email / Username | Password | Campus |
|---|---|---|---|
| **Student** (`2026001`) | `student@antixor.edu` (`2026001`) | `CampusDemo2026!` | Campus A |
| **Lecturer** (`LEC-2026-01`) | `lecturer@antixor.edu` (`lecturer1`) | `CampusDemo2026!` | Campus B |
| **University Admin** | `admin@antixor.edu` (`univadmin`) | `CampusDemo2026!` | Campus A |
| **System Admin** | `sysadmin@antixor.edu` (`sysadmin`) | `CampusDemo2026!` | Campus A |

---

## 7. Key API Endpoints

- `GET /api/health` — Server & campus node readiness probe
- `GET /api/public/bootstrap` — Public settings, campuses, programmes, news, events, testimonials
- `POST /api/public/apply` — Submit prospective student admission application
- `POST /api/auth/login` | `POST /api/auth/firebase-exchange` | `POST /api/auth/logout` | `GET /api/auth/me`
- `GET /api/students` | `POST /api/students` | `PUT /api/students/:id` (OCC `expectedVersion` checked) | `GET /api/students/export/csv`
- `GET /api/courses` | `POST /api/courses` | `PUT /api/courses/:id` | `DELETE /api/courses/:id`
- `GET /api/registrations` | `POST /api/registrations`
- `GET /api/results` | `POST /api/results` | `PUT /api/results/:id` (draft/approved/published lifecycle & OCC)
- `GET /api/distributed/overview` | `GET /api/distributed/replicas/:campusId`
- `POST /api/distributed/nodes/:campusId/fail` | `POST /api/distributed/nodes/:campusId/restore`
- `POST /api/distributed/sync/run` | `POST /api/distributed/sync/retry/:id` | `POST /api/distributed/conflicts/resolve/:id`
- `GET /api/system/performance` | `GET /api/system/audit-logs` | `GET /api/system/backups` | `POST /api/system/backups/:id/restore`

---

## 8. Verification Scenarios

1. **Authentication & Role Isolation**: Valid credentials issue role-scoped portals; invalid credentials return `401`; non-system roles calling `/api/system/users` receive `403`.
2. **Duplicate Prevention**: Registering an existing `studentId` or `courseCode` returns `409 Conflict`.
3. **Course & Registration Flow**: Admin creates course & assigns lecturer -> student registers -> course appears in `/api/registrations`.
4. **Marks Entry & Publication**: Lecturer saves marks (`Draft`) -> hidden from student -> Admin sets `Published` -> visible in Student Portal & GPA summary.
5. **Multi-Campus Replication**: Updating a student at `campus-a` increments `version` and replicates to `campus-b` and `campus-c`.
6. **OCC Conflict (`v5 -> v6`)**: Reading Jane Wambui (`2026001`) at `v5`, updating from Campus A to `v6`, then submitting a stale `v5` update from Campus B rejects with `409` and logs a `record_conflicts` entry.
7. **Node Failure & Failover**: Failing `campus-b` sets `OFFLINE`, redirects reads to a healthy node (`failoverRedirected: true`), and queues missed writes in `synchronization_events`.
8. **Node Recovery**: Restoring `campus-b` replays pending/failed outbox events, restores replica parity, and records `recoveryTimeMs`.
9. **Unauthorized Access Blocking**: Student querying another student's `studentId` receives `403` and appends `UNAUTHORIZED_RESULTS_ACCESS` to `audit_logs`.
10. **Performance Telemetry**: `/api/system/performance` exposes measured endpoint latency, replica availability percentage, throughput, network latency, and recovery metrics.
