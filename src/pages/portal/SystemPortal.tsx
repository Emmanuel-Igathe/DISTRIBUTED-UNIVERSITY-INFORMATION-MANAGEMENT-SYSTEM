import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  HardDriveDownload,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  AuditLog,
  BackupLog,
  Campus,
  CampusReplicaSnapshot,
  CampusServer,
  LoginHistoryEntry,
  PublicUser,
  RecordConflict,
  RoleDefinition,
  ServerHealthLog,
  SynchronizationEvent,
  SynchronizationLog,
  SystemSettings,
} from '../../shared/types.ts';

export type SystemSection =
  | 'dashboard'
  | 'campuses'
  | 'servers'
  | 'replication'
  | 'synchronization'
  | 'conflicts'
  | 'failures'
  | 'recovery'
  | 'users'
  | 'roles'
  | 'audit-logs'
  | 'backups'
  | 'performance'
  | 'settings';

interface DistributedOverviewResponse {
  campuses: Campus[];
  campusServers: CampusServer[];
  replicaSummaries: Array<{
    campusId: string;
    campusName: string;
    lastSyncedAt: string;
    syncLagCount: number;
    counts: { students: number; courses: number; lecturers: number; results: number };
  }>;
  syncEvents: SynchronizationEvent[];
  syncLogs: SynchronizationLog[];
  conflicts: RecordConflict[];
  healthLogs: ServerHealthLog[];
}

interface PerformanceResponse {
  overallAvailabilityPct: number;
  throughputPerSec: number;
  totalProcessedRequests: number;
  observationWindowSeconds: number;
  campusMetrics: Array<{
    campusId: string;
    campusName: string;
    serverStatus: string;
    availabilityPct: number;
    avgResponseMs: number;
    avgLatencyMs: number;
    measuredOpsCount: number;
  }>;
  operationBreakdown: Array<{
    operation: string;
    count: number;
    avgResponseMs: number;
    maxResponseMs: number;
  }>;
  recentMeasurements: Array<{
    id: string;
    operation: string;
    campusId: string;
    responseTimeMs: number;
    networkLatencyMs: number;
    timestamp: string;
  }>;
  recentRecoveries: ServerHealthLog[];
}

export function SystemPortal({ section }: { section: SystemSection }) {
  const { apiFetch, token } = useAuth();
  const [dist, setDist] = useState<DistributedOverviewResponse | null>(null);
  const [perf, setPerf] = useState<PerformanceResponse | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryEntry[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [backups, setBackups] = useState<BackupLog[]>([]);
  const [sysSettings, setSysSettings] = useState<SystemSettings | null>(null);

  const [selectedReplicaCampus, setSelectedReplicaCampus] = useState('campus-a');
  const [replicaDetail, setReplicaDetail] = useState<{
    servedByCampus: string;
    failoverRedirected: boolean;
    replica: CampusReplicaSnapshot;
  } | null>(null);

  const [newCampus, setNewCampus] = useState({ code: '', name: '', city: '', address: '' });
  const [newUser, setNewUser] = useState({ email: '', displayName: '', role: 'student', campusId: 'campus-a', password: 'CampusUser2026!' });
  const [backupNotes, setBackupNotes] = useState('Scheduled pre-maintenance snapshot');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [d, p] = await Promise.all([
        apiFetch<DistributedOverviewResponse>('/api/distributed/overview'),
        apiFetch<PerformanceResponse>('/api/system/performance'),
      ]);
      setDist(d);
      setPerf(p);

      if (section === 'users' || section === 'dashboard') {
        const uRes = await apiFetch<{ users: PublicUser[]; loginHistory: LoginHistoryEntry[] }>('/api/system/users');
        setUsers(uRes.users);
        setLoginHistory(uRes.loginHistory);
      }
      if (section === 'roles') {
        const rRes = await apiFetch<{ roles: RoleDefinition[] }>('/api/system/roles');
        setRoles(rRes.roles);
      }
      if (section === 'audit-logs') {
        const aRes = await apiFetch<{ auditLogs: AuditLog[]; loginHistory: LoginHistoryEntry[] }>('/api/system/audit-logs');
        setAuditLogs(aRes.auditLogs);
        setLoginHistory(aRes.loginHistory);
      }
      if (section === 'backups') {
        const bRes = await apiFetch<{ backups: BackupLog[] }>('/api/system/backups');
        setBackups(bRes.backups);
      }
      if (section === 'settings') {
        const sRes = await apiFetch<{ systemSettings: SystemSettings }>('/api/system/settings');
        setSysSettings(sRes.systemSettings);
      }
      if (section === 'replication') {
        const rep = await apiFetch<{
          servedByCampus: string;
          failoverRedirected: boolean;
          replica: CampusReplicaSnapshot;
        }>(`/api/distributed/replicas/${selectedReplicaCampus}`);
        setReplicaDetail(rep);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load distributed system telemetry.');
    }
  };

  useEffect(() => {
    void loadData();
  }, [section, selectedReplicaCampus]);

  const handleFailCampus = async (campusId: string) => {
    setError('');
    setFeedback('');
    try {
      await apiFetch(`/api/distributed/nodes/${campusId}/fail`, { method: 'POST' });
      setFeedback(`Simulated failure triggered on ${campusId}. Reads redirected to healthy peer; writes queued.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failure simulation error.');
    }
  };

  const handleRestoreCampus = async (campusId: string) => {
    setError('');
    setFeedback('');
    try {
      const res = await apiFetch<{ recoveryTimeMs: number; syncResult: { succeeded: number } }>(
        `/api/distributed/nodes/${campusId}/restore`,
        { method: 'POST' },
      );
      setFeedback(
        `Restored ${campusId} in ${res.recoveryTimeMs} ms. Replayed ${res.syncResult.succeeded} missed synchronization event(s).`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery error.');
    }
  };

  const handleDownloadBackup = async (backupId: string) => {
    const resp = await fetch(`/api/system/backups/${backupId}/download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) return;
    const text = await resp.text();
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${backupId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onlineCount = dist?.campusServers.filter((s) => s.serverStatus === 'ONLINE').length ?? 0;
  const offlineCount = dist?.campusServers.filter((s) => s.serverStatus === 'OFFLINE').length ?? 0;
  const pendingSyncs = dist?.syncEvents.filter((e) => e.status === 'Pending' || e.status === 'Failed').length ?? 0;
  const openConflicts = dist?.conflicts.filter((c) => c.status === 'Open').length ?? 0;

  return (
    <PortalLayout
      title="Distributed Infrastructure & System Control"
      subtitle="Simulated 3-campus logical nodes with real transaction versioning, outbox synchronization, failover, and measured latency"
    >
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {section === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Campus Nodes Status</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">
                {onlineCount} Online / {offlineCount} Offline
              </p>
              <p className="text-xs text-slate-500 mt-1">Total Campuses: {dist?.campuses.length ?? 3}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">System Availability</p>
              <p className="text-2xl font-bold text-[#064E3B] mt-1 tabular-nums">
                {perf?.overallAvailabilityPct.toFixed(2) ?? '100.00'}%
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">Throughput: {perf?.throughputPerSec ?? 0} req/s</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Pending Sync Queue</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{pendingSyncs}</p>
              <p className="text-xs text-slate-500 mt-1">Open OCC Conflicts: {openConflicts}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Registered Users</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{users.length}</p>
              <p className="text-xs text-slate-500 mt-1">RBAC Enforced</p>
            </div>
          </div>

          {/* Three Campus Quick Node Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(dist?.campusServers || []).map((srv) => {
              const isOnline = srv.serverStatus === 'ONLINE';
              return (
                <div key={srv.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono text-slate-500">{srv.nodeHostname}</p>
                      <h3 className="font-bold text-sm text-[#071D2C] mt-0.5">{srv.campusName}</h3>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                        isOnline ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {srv.serverStatus}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-[#F5F8F6] p-3 rounded-lg">
                    <div>
                      <span className="text-slate-400 block">Replica DB</span>
                      <span className="font-semibold">{srv.databaseStatus}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Base Latency</span>
                      <span className="font-mono tabular-nums">{srv.baseLatencyMs} ms</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {isOnline ? (
                      <button
                        type="button"
                        onClick={() => handleFailCampus(srv.campusId)}
                        className="flex-1 py-2 rounded-lg border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
                      >
                        Simulate Failure
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRestoreCampus(srv.campusId)}
                        className="flex-1 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#003F32]"
                      >
                        Restore Server
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Performance Overview Chart */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="font-bold text-base text-[#071D2C] mb-4">Measured Response Time by Operation (ms)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={perf?.operationBreakdown || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="operation" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="avgResponseMs" name="Avg Response (ms)" fill="#064E3B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {section === 'campuses' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                await apiFetch('/api/system/campuses', { method: 'POST', body: JSON.stringify(newCampus) });
                setNewCampus({ code: '', name: '', city: '', address: '' });
                setFeedback('New campus node provisioned with application server and database replica.');
                await loadData();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to add campus.');
              }
            }}
            className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
          >
            <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#064E3B]" /> Scale Distributed Network: Add Campus Node
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input required placeholder="Code (e.g. CMP-D)" value={newCampus.code} onChange={(e) => setNewCampus({ ...newCampus, code: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required placeholder="Campus Name" value={newCampus.name} onChange={(e) => setNewCampus({ ...newCampus, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required placeholder="City" value={newCampus.city} onChange={(e) => setNewCampus({ ...newCampus, city: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold">Provision Campus</button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(dist?.campuses || []).map((c) => (
              <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
                <p className="font-mono text-xs text-[#064E3B] font-semibold">{c.code}</p>
                <h3 className="font-bold text-base text-[#071D2C]">{c.name}</h3>
                <p className="text-xs text-slate-600">{c.city} · {c.address}</p>
                <p className="text-xs text-slate-500">{c.isPrimaryAuthority ? 'Authoritative Coordinator' : 'Regional Campus Replica'}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'servers' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2"><Server className="w-4 h-4 text-[#064E3B]" /> Campus Application Servers</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-5 py-3">Campus</th>
                  <th className="px-5 py-3">Host</th>
                  <th className="px-5 py-3">Server Status</th>
                  <th className="px-5 py-3">Database Sync</th>
                  <th className="px-5 py-3">Latency</th>
                  <th className="px-5 py-3">Last Sync</th>
                  <th className="px-5 py-3">Failover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(dist?.campusServers || []).map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3.5 font-semibold">{s.campusName}</td>
                    <td className="px-5 py-3.5 font-mono text-xs">{s.nodeHostname}</td>
                    <td className="px-5 py-3.5 font-semibold">{s.serverStatus}</td>
                    <td className="px-5 py-3.5">{s.databaseStatus}</td>
                    <td className="px-5 py-3.5 font-mono tabular-nums">{s.baseLatencyMs} ms</td>
                    <td className="px-5 py-3.5 font-mono text-xs">{new Date(s.lastSyncAt).toLocaleTimeString()}</td>
                    <td className="px-5 py-3.5 text-xs">{s.redirectedToCampusId || 'Direct'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'replication' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#064E3B]" />
              <span className="text-sm font-bold text-[#071D2C]">Inspect Campus Database Replica:</span>
            </div>
            <div className="flex gap-2">
              {(dist?.campuses || []).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedReplicaCampus(c.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                    selectedReplicaCampus === c.id ? 'bg-[#064E3B] text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {c.shortName}
                </button>
              ))}
            </div>
          </div>

          {replicaDetail && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              {replicaDetail.failoverRedirected && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Requested replica ({selectedReplicaCampus}) is OFFLINE. Showing read failover data from {replicaDetail.servedByCampus}.
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>Replica: <strong>{replicaDetail.replica.campusName}</strong></span>
                <span className="font-mono">Last Synced: {new Date(replicaDetail.replica.lastSyncedAt).toLocaleString()} · Lag: {replicaDetail.replica.syncLagCount}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Student ID</th>
                      <th className="px-4 py-2.5">Student Name</th>
                      <th className="px-4 py-2.5">Programme</th>
                      <th className="px-4 py-2.5">Replica Version</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {Object.values(replicaDetail.replica.students).map((stu) => (
                      <tr key={stu.id}>
                        <td className="px-4 py-2.5 font-mono text-[#064E3B]">{stu.studentId}</td>
                        <td className="px-4 py-2.5">{stu.firstName} {stu.lastName}</td>
                        <td className="px-4 py-2.5">{stu.programmeTitle}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">v{stu.version}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {section === 'synchronization' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-base text-[#071D2C]">Durable Synchronization Outbox</h2>
              <p className="text-xs text-slate-500">Idempotent cross-campus replication queue with retry tracking</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const r = await apiFetch<{ result: { processed: number; succeeded: number; failed: number } }>('/api/distributed/sync/run', { method: 'POST' });
                setFeedback(`Sync sweep completed: ${r.result.succeeded} succeeded, ${r.result.failed} deferred.`);
                await loadData();
              }}
              className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Process Pending Queue
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F5F8F6] text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Source → Target</th>
                    <th className="px-4 py-3">Record</th>
                    <th className="px-4 py-3">Version</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Timestamp / Error</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(dist?.syncEvents || []).map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-4 py-3 font-mono">{ev.sourceCampus} → {ev.destinationCampus}</td>
                      <td className="px-4 py-3">{ev.recordType} · <span className="font-mono">{ev.recordId}</span></td>
                      <td className="px-4 py-3 font-mono tabular-nums">v{ev.previousVersion} → v{ev.currentVersion}</td>
                      <td className="px-4 py-3 font-semibold">{ev.status}</td>
                      <td className="px-4 py-3 text-slate-500">
                        <div>{new Date(ev.createdAt).toLocaleTimeString()}</div>
                        {ev.errorDetails && <div className="text-red-600">{ev.errorDetails}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {(ev.status === 'Pending' || ev.status === 'Failed') && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/distributed/sync/retry/${ev.id}`, { method: 'POST' });
                              await loadData();
                            }}
                            className="text-[#064E3B] font-semibold hover:underline"
                          >
                            Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(dist?.syncEvents || []).length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No synchronization events logged yet. Update a student, course, or result to trigger replication.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {section === 'conflicts' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-base text-[#071D2C]">Optimistic Concurrency Control (OCC) Conflicts</h2>
              <p className="text-xs text-slate-500">Stale updates from concurrent campus edits are rejected rather than blindly overwriting newer versions.</p>
            </div>
          </div>
          {(dist?.conflicts || []).map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-red-700">
                  {c.recordType.toUpperCase()} {c.recordId} · Expected v{c.expectedVersion} vs Authoritative v{c.actualVersion}
                </span>
                <span className="text-xs font-semibold text-slate-600">{c.status}</span>
              </div>
              <p className="text-sm text-slate-700">{c.message}</p>
              <p className="text-xs text-slate-500">Source: {c.sourceCampus} · Attempted by {c.attemptedBy}</p>
              {c.status === 'Open' && (
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/distributed/conflicts/resolve/${c.id}`, { method: 'POST', body: JSON.stringify({ action: 'retry' }) });
                      setFeedback(`Retried ${c.recordId} against latest version and synchronized.`);
                      await loadData();
                    }}
                    className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold"
                  >
                    Retry Using Latest Version (v{c.actualVersion})
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/distributed/conflicts/resolve/${c.id}`, { method: 'POST', body: JSON.stringify({ action: 'dismiss' }) });
                      await loadData();
                    }}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ))}
          {(dist?.conflicts || []).length === 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No concurrency conflicts recorded yet. Use “Test Conflict” on the Students management page to simulate a stale V5 write.
            </div>
          )}
        </div>
      )}

      {(section === 'failures' || section === 'recovery') && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#064E3B]" />
              {section === 'failures' ? 'Simulate Campus Server Failure' : 'Campus Fault Recovery & Replay'}
            </h2>
            <p className="text-xs text-slate-600">
              Simulated infrastructure outage within this runtime: setting a node OFFLINE disables direct routing to that campus, redirects eligible reads to healthy replicas, and queues missed updates until Restore Campus Server is invoked.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(dist?.campusServers || []).map((srv) => {
                const offline = srv.serverStatus === 'OFFLINE';
                return (
                  <div key={srv.id} className="p-4 rounded-xl border border-slate-200 bg-[#F5F8F6] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#071D2C]">{srv.campusName}</span>
                      <span className={`text-xs font-bold ${offline ? 'text-red-700' : 'text-emerald-700'}`}>{srv.serverStatus}</span>
                    </div>
                    <p className="text-xs text-slate-500">DB Status: {srv.databaseStatus}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={offline}
                        onClick={() => handleFailCampus(srv.campusId)}
                        className="flex-1 py-2 rounded-lg border border-red-300 bg-white text-red-700 text-xs font-semibold disabled:opacity-40"
                      >
                        Simulate Campus Failure
                      </button>
                      <button
                        type="button"
                        disabled={!offline}
                        onClick={() => handleRestoreCampus(srv.campusId)}
                        className="flex-1 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold disabled:opacity-40"
                      >
                        Restore Campus Server
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="font-bold text-sm text-[#071D2C]">Failure & Recovery Event Log</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {(dist?.healthLogs || []).map((hl) => (
                <div key={hl.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono font-bold text-[#064E3B] mr-2">{hl.campusId}</span>
                    <span className="font-semibold mr-2">{hl.eventType}</span>
                    <span className="text-slate-600">{hl.details}</span>
                  </div>
                  <div className="font-mono text-slate-500 tabular-nums">
                    {hl.recoveryTimeMs !== null ? `Recovery: ${hl.recoveryTimeMs} ms · ` : ''}
                    {new Date(hl.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'users' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                await apiFetch('/api/system/users', { method: 'POST', body: JSON.stringify(newUser) });
                setNewUser({ email: '', displayName: '', role: 'student', campusId: 'campus-a', password: 'CampusUser2026!' });
                setFeedback('User provisioned with scrypt password hash.');
                await loadData();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to create user.');
              }
            }}
            className="bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-5 gap-3"
          >
            <input required type="email" placeholder="User Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input required placeholder="Full Name" value={newUser.displayName} onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
              <option value="student">Student</option>
              <option value="lecturer">Lecturer</option>
              <option value="university_admin">University Admin</option>
              <option value="system_admin">System Admin</option>
            </select>
            <select value={newUser.campusId} onChange={(e) => setNewUser({ ...newUser, campusId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
              <option value="campus-a">Campus A</option><option value="campus-b">Campus B</option><option value="campus-c">Campus C</option>
            </select>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold">Create User</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-5 py-3">Name & Email</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Campus</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#071D2C]">{u.displayName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">{u.role}</td>
                    <td className="px-5 py-3.5">{u.campusId}</td>
                    <td className="px-5 py-3.5">{u.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/system/users/${u.id}`, { method: 'PUT', body: JSON.stringify({ isActive: !u.isActive }) });
                          await loadData();
                        }}
                        className="text-xs font-semibold text-[#064E3B] hover:underline"
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="font-bold text-sm text-[#071D2C] mb-3">Recent Authentication Attempts</h3>
            <div className="space-y-1.5 text-xs">
              {loginHistory.slice(0, 12).map((l) => (
                <div key={l.id} className="flex justify-between py-1.5 border-b border-slate-100">
                  <span>{l.email} ({l.role}) · <strong>{l.outcome}</strong></span>
                  <span className="font-mono text-slate-500">{new Date(l.timestamp).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#064E3B]" />
                <h3 className="font-bold text-base text-[#071D2C]">{r.name}</h3>
              </div>
              <p className="text-sm text-slate-600">{r.description}</p>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 font-mono">
                {r.permissions.join(' · ')}
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'audit-logs' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-bold text-base text-[#071D2C]">Security & Data Audit Trail</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F5F8F6] text-slate-600">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-mono text-slate-500">{new Date(a.timestamp).toLocaleString()}</td>
                    <td className="px-4 py-3">{a.actorEmail} ({a.actorRole})</td>
                    <td className="px-4 py-3 font-mono">{a.action}</td>
                    <td className={`px-4 py-3 font-bold ${a.outcome === 'DENIED' || a.outcome === 'CONFLICT' ? 'text-red-700' : 'text-emerald-700'}`}>{a.outcome}</td>
                    <td className="px-4 py-3 text-slate-600">{a.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'backups' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
              <HardDriveDownload className="w-4 h-4 text-[#064E3B]" /> Snapshot Backup & Recovery Management
            </h2>
            <p className="text-xs text-slate-500">
              Creates a SHA-256 verified JSON export of all authoritative and campus-replicated academic tables (simulated snapshot archive within this runtime).
            </p>
            <div className="flex flex-wrap gap-3">
              <input
                value={backupNotes}
                onChange={(e) => setBackupNotes(e.target.value)}
                placeholder="Backup notes..."
                className="flex-1 min-w-[240px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/api/system/backups', { method: 'POST', body: JSON.stringify({ notes: backupNotes }) });
                  setFeedback('Snapshot backup created and verified.');
                  await loadData();
                }}
                className="px-5 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold"
              >
                Create Backup Snapshot
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F5F8F6] text-slate-600">
                <tr>
                  <th className="px-5 py-3">Backup ID</th>
                  <th className="px-5 py-3">Records</th>
                  <th className="px-5 py-3">Checksum (SHA-256)</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backups.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3.5 font-mono">{b.id}</td>
                    <td className="px-5 py-3.5 tabular-nums">{b.recordCount} ({b.sizeBytes} B)</td>
                    <td className="px-5 py-3.5 font-mono text-slate-500">{b.checksumSha256.slice(0, 18)}...</td>
                    <td className="px-5 py-3.5 font-semibold">{b.status}</td>
                    <td className="px-5 py-3.5 space-x-3">
                      <button type="button" onClick={() => handleDownloadBackup(b.id)} className="text-[#064E3B] font-semibold hover:underline inline-flex items-center gap-1">
                        <Download className="w-3 h-3" /> Export
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiFetch(`/api/system/backups/${b.id}/restore`, { method: 'POST' });
                            setFeedback(`Restored system state from ${b.id}.`);
                            await loadData();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Baseline seed snapshot cannot be restored; create a manual snapshot first.');
                          }
                        }}
                        className="text-amber-700 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'performance' && perf && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Overall System Availability</p>
              <p className="text-2xl font-bold text-[#064E3B] mt-1 tabular-nums">{perf.overallAvailabilityPct.toFixed(3)}%</p>
              <p className="text-[11px] text-slate-400 mt-1">(Uptime / Total Observed) × 100</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Measured Throughput</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{perf.throughputPerSec} req/s</p>
              <p className="text-[11px] text-slate-400 mt-1">{perf.totalProcessedRequests} processed requests</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Observation Window</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{perf.observationWindowSeconds} s</p>
              <p className="text-[11px] text-slate-400 mt-1">Live runtime measurement</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Failure Recovery Events</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{perf.recentRecoveries.length}</p>
              <p className="text-[11px] text-slate-400 mt-1">Measured Restore − Failure Detected</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h3 className="font-bold text-sm text-[#071D2C] mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#064E3B]" /> Campus Response & Network Latency (ms)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perf.campusMetrics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="campusId" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="avgResponseMs" name="Avg Response (ms)" fill="#064E3B" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="avgLatencyMs" name="Network Latency (ms)" fill="#0AA66A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h3 className="font-bold text-sm text-[#071D2C] mb-4">Recent Request Timing Trend (ms)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={perf.recentMeasurements.slice().reverse()}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="operation" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="responseTimeMs" name="Response Time (ms)" stroke="#064E3B" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'settings' && sysSettings && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <h2 className="font-bold text-base text-[#071D2C]">Distributed & Security Settings</h2>
          <p className="text-xs text-slate-600 bg-[#F5F8F6] p-3.5 rounded-lg border border-slate-200">{sysSettings.simulationModeNotice}</p>
          <div className="flex items-center gap-3">
            <input
              id="auto-sync"
              type="checkbox"
              checked={sysSettings.autoSyncOnCommit}
              onChange={(e) => setSysSettings({ ...sysSettings, autoSyncOnCommit: e.target.checked })}
            />
            <label htmlFor="auto-sync" className="text-sm font-medium text-[#071D2C]">
              Automatically dispatch outbox synchronization to healthy campus replicas on commit
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Max Failed Login Attempts Before Lockout</label>
            <input
              type="number"
              min={3}
              max={10}
              value={sysSettings.maxFailedLoginAttempts}
              onChange={(e) => setSysSettings({ ...sysSettings, maxFailedLoginAttempts: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm w-32"
            />
          </div>
          <button
            type="button"
            onClick={async () => {
              await apiFetch('/api/system/settings', { method: 'PUT', body: JSON.stringify(sysSettings) });
              setFeedback('System settings saved.');
            }}
            className="px-5 py-2.5 rounded-lg bg-[#064E3B] text-white text-sm font-semibold"
          >
            Save Settings
          </button>
        </div>
      )}
    </PortalLayout>
  );
}
