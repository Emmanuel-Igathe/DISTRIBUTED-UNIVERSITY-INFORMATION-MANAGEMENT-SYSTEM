import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, BookOpen, CheckCircle2, ClipboardCheck, GraduationCap, Megaphone, UserCheck } from 'lucide-react';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Announcement, CourseRecord, CourseRegistration, ExaminationResult, StudentRecord } from '../../shared/types.ts';

export function StudentPortal({ section }: { section: 'dashboard' | 'profile' | 'courses' | 'results' | 'announcements' }) {
  const { user, apiFetch, activeCampusId } = useAuth();
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [registrations, setRegistrations] = useState<CourseRegistration[]>([]);
  const [results, setResults] = useState<ExaminationResult[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [servedBy, setServedBy] = useState<string>('');
  const [failover, setFailover] = useState(false);

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [stuRes, crsRes, regRes, resRes, commRes] = await Promise.all([
        apiFetch<{ students: StudentRecord[]; servedByCampus: string; failoverRedirected: boolean }>('/api/students'),
        apiFetch<{ courses: CourseRecord[] }>('/api/courses'),
        apiFetch<{ registrations: CourseRegistration[] }>('/api/registrations'),
        apiFetch<{ results: ExaminationResult[] }>('/api/results'),
        apiFetch<{ announcements: Announcement[] }>('/api/communication/overview'),
      ]);
      const me = stuRes.students[0] || null;
      setStudent(me);
      setServedBy(stuRes.servedByCampus);
      setFailover(stuRes.failoverRedirected);
      if (me) {
        setPhone(me.phone);
        setAddress(me.address);
      }
      setCourses(crsRes.courses);
      setRegistrations(regRes.registrations);
      setResults(resRes.results);
      setAnnouncements(commRes.announcements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student data.');
    }
  };

  useEffect(() => {
    void loadData();
  }, [activeCampusId]);

  const handleUpdateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    setFeedback('');
    setError('');
    try {
      await apiFetch(`/api/students/${student.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          phone,
          address,
          expectedVersion: student.version,
          sourceCampus: activeCampusId,
        }),
      });
      setFeedback('Contact details updated and synchronized across campuses.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleEnroll = async (courseId: string) => {
    setError('');
    setFeedback('');
    try {
      await apiFetch('/api/registrations', {
        method: 'POST',
        body: JSON.stringify({ courseId }),
      });
      setFeedback('Course registration confirmed.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  const enrolledCodes = new Set(registrations.map((r) => r.courseCode));
  const avgMarks = results.length
    ? Math.round(results.reduce((a, r) => a + (r.marksObtained / r.maxMarks) * 100, 0) / results.length)
    : 0;

  return (
    <PortalLayout
      title={
        section === 'dashboard'
          ? `Welcome, ${student ? `${student.firstName} ${student.lastName}` : user?.displayName}`
          : section === 'profile'
            ? 'Student Profile & Registration'
            : section === 'courses'
              ? 'Registered Courses'
              : section === 'results'
                ? 'Published Examination Results'
                : 'Campus Announcements'
      }
      subtitle={`Served by ${servedBy || activeCampusId}${failover ? ' (Failover Redirection Active)' : ''}`}
    >
      {failover && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          Requested node is temporarily unavailable. Your academic read request was automatically served via healthy replica {servedBy}.
        </div>
      )}
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {section === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Student ID</p>
              <p className="font-mono font-bold text-lg text-[#071D2C] mt-1 tabular-nums">{student?.studentId || user?.linkedEntityId || '—'}</p>
              <p className="text-xs text-[#064E3B] mt-1">{student?.programmeTitle || 'Academic Programme'}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Assigned Campus & Semester</p>
              <p className="font-bold text-lg text-[#071D2C] mt-1">{student?.campusId?.toUpperCase() || 'CAMPUS-A'}</p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">Year {student?.yearOfStudy || 1} · Semester {student?.currentSemester || 1}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Registered Courses</p>
              <p className="font-bold text-2xl text-[#071D2C] mt-1 tabular-nums">{registrations.length}</p>
              <p className="text-xs text-slate-500 mt-1">Current academic term</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Published Average Score</p>
              <p className="font-bold text-2xl text-[#064E3B] mt-1 tabular-nums">{avgMarks}%</p>
              <p className="text-xs text-slate-500 mt-1">{results.length} published examination(s)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="font-bold text-base text-[#071D2C] mb-4">Academic Performance Overview</h2>
              {results.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={results.map((r) => ({ course: r.courseCode, score: r.marksObtained }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="course" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="score" fill="#064E3B" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-10 text-center">No published examination results available yet.</p>
              )}
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#064E3B]" /> Recent Announcements
              </h2>
              <div className="space-y-3">
                {announcements.slice(0, 3).map((a) => (
                  <div key={a.id} className="p-3.5 rounded-lg bg-[#F5F8F6] border border-slate-200/60">
                    <p className="text-xs font-bold text-[#071D2C]">{a.title}</p>
                    <p className="text-xs text-slate-600 mt-1">{a.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'profile' && student && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#064E3B] text-white flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-lg text-[#071D2C]">{student.firstName} {student.middleName} {student.lastName}</h2>
                  <p className="text-xs text-slate-500 font-mono">ID: {student.studentId} · Record Version v{student.version}</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-emerald-700">{student.status}</span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><p className="text-xs text-slate-500">Email</p><p className="font-medium">{student.email}</p></div>
              <div><p className="text-xs text-slate-500">Programme</p><p className="font-medium">{student.programmeTitle}</p></div>
              <div><p className="text-xs text-slate-500">Campus</p><p className="font-medium">{student.campusId}</p></div>
              <div><p className="text-xs text-slate-500">Admission Date</p><p className="font-medium tabular-nums">{student.admissionDate}</p></div>
              <div><p className="text-xs text-slate-500">Year / Semester</p><p className="font-medium tabular-nums">Year {student.yearOfStudy}, Sem {student.currentSemester}</p></div>
              <div><p className="text-xs text-slate-500">Last Modified Node</p><p className="font-medium">{student.lastModifiedByCampus}</p></div>
            </div>
          </div>

          <form onSubmit={handleUpdateContact} className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#064E3B]" /> Update Permitted Details
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Residential Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32]">
              Save Contact Update (v{student.version})
            </button>
          </form>
        </div>
      )}

      {section === 'courses' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2"><BookOpen className="w-4 h-4 text-[#064E3B]" /> My Registered Courses</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                  <tr>
                    <th className="px-6 py-3">Course Code</th>
                    <th className="px-6 py-3">Academic Year</th>
                    <th className="px-6 py-3">Semester</th>
                    <th className="px-6 py-3">Campus</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registrations.map((r) => (
                    <tr key={r.id}>
                      <td className="px-6 py-3.5 font-mono font-semibold text-[#064E3B]">{r.courseCode}</td>
                      <td className="px-6 py-3.5 tabular-nums">{r.academicYear}</td>
                      <td className="px-6 py-3.5 tabular-nums">{r.semester}</td>
                      <td className="px-6 py-3.5">{r.campusId}</td>
                      <td className="px-6 py-3.5 text-emerald-700 font-semibold">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="font-bold text-base text-[#071D2C] mb-4">Available Courses Across Campuses</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {courses.map((c) => {
                const already = enrolledCodes.has(c.courseCode);
                return (
                  <div key={c.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono text-[#064E3B] font-semibold">{c.courseCode} · {c.creditHours} Credits</p>
                      <p className="font-bold text-sm text-[#071D2C]">{c.courseName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{c.campusId}</p>
                    </div>
                    <button
                      type="button"
                      disabled={already}
                      onClick={() => handleEnroll(c.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 ${
                        already ? 'bg-slate-100 text-slate-500' : 'bg-[#064E3B] text-white hover:bg-[#003F32]'
                      }`}
                    >
                      {already ? 'Enrolled' : 'Register'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {section === 'results' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#064E3B]" /> Official Published Examination Results
            </h2>
            <span className="text-xs text-slate-500">Draft & pending results remain hidden until published</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-6 py-3">Course</th>
                  <th className="px-6 py-3">Exam Type</th>
                  <th className="px-6 py-3">Score</th>
                  <th className="px-6 py-3">Grade</th>
                  <th className="px-6 py-3">Semester</th>
                  <th className="px-6 py-3">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r.id}>
                    <td className="px-6 py-3.5">
                      <p className="font-mono font-semibold text-[#064E3B]">{r.courseCode}</p>
                      <p className="text-xs text-slate-500">{r.courseName}</p>
                    </td>
                    <td className="px-6 py-3.5">{r.examType}</td>
                    <td className="px-6 py-3.5 font-mono tabular-nums">{r.marksObtained} / {r.maxMarks}</td>
                    <td className="px-6 py-3.5 font-bold text-[#071D2C]">{r.grade}</td>
                    <td className="px-6 py-3.5 tabular-nums">{r.academicYear} · S{r.semester}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-500">v{r.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'announcements' && (
        <div className="space-y-4">
          {announcements.map((a) => (
            <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-6 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-[#071D2C]">{a.title}</h3>
                <span className="text-xs text-slate-500">{a.campusId} · {a.audience}</span>
              </div>
              <p className="text-sm text-slate-600">{a.message}</p>
              <p className="text-xs text-slate-400">Posted by {a.authorName}</p>
            </div>
          ))}
        </div>
      )}
    </PortalLayout>
  );
}
