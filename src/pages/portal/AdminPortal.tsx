import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  History,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  Announcement,
  CourseRecord,
  CourseRegistration,
  Examination,
  ExaminationResult,
  LecturerRecord,
  NewsArticle,
  Programme,
  StudentRecord,
  Testimonial,
  UniversityEvent,
  UniversitySettings,
} from '../../shared/types.ts';

export function AdminPortal({
  section,
}: {
  section:
    | 'dashboard'
    | 'students'
    | 'courses'
    | 'lecturers'
    | 'registrations'
    | 'examinations'
    | 'results'
    | 'announcements'
    | 'content';
}) {
  const { apiFetch, activeCampusId } = useAuth();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [lecturers, setLecturers] = useState<LecturerRecord[]>([]);
  const [registrations, setRegistrations] = useState<CourseRegistration[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [results, setResults] = useState<ExaminationResult[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [events, setEvents] = useState<UniversityEvent[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [univSettings, setUnivSettings] = useState<UniversitySettings | null>(null);

  const [search, setSearch] = useState('');
  const [filterCampus, setFilterCampus] = useState('all');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Student create / edit state (supports OCC version testing)
  const [studentForm, setStudentForm] = useState({
    studentId: '',
    firstName: '',
    middleName: '',
    lastName: '',
    email: '',
    phone: '',
    campusId: 'campus-a',
    programmeId: 'prog-cs',
    yearOfStudy: '1',
    currentSemester: '1',
  });
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [editVersionOverride, setEditVersionOverride] = useState<string>('');
  const [historyModal, setHistoryModal] = useState<{ studentId: string; entries: Array<{ version: number; changedBy: string; campusId: string; summary: string; timestamp: string }> } | null>(null);

  // Course / Lecturer / Exam / CMS forms
  const [courseForm, setCourseForm] = useState({ courseCode: '', courseName: '', creditHours: '3', campusId: 'campus-a', lecturerId: 'LEC-2026-01', programmeId: 'prog-cs' });
  const [lecturerForm, setLecturerForm] = useState({ lecturerId: '', firstName: '', lastName: '', email: '', specialization: '', campusId: 'campus-a' });
  const [regForm, setRegForm] = useState({ studentId: '', courseId: '' });
  const [examForm, setExamForm] = useState({ examCode: '', title: '', courseCode: '', examType: 'Final Exam', examDate: '2026-12-20', campusId: 'campus-a' });
  const [annForm, setAnnForm] = useState({ title: '', message: '', audience: 'All', campusId: 'all' });
  const [newsForm, setNewsForm] = useState({ title: '', summary: '', category: 'Academics', campusId: 'campus-a' });
  const [progForm, setProgForm] = useState({ code: '', title: '', level: 'Undergraduate', description: '', durationYears: '4' });
  const [eventForm, setEventForm] = useState({ title: '', description: '', eventDate: '2027-01-20', location: 'Campus A Main Hall' });
  const [testForm, setTestForm] = useState({ studentName: '', programme: '', quote: '', rating: '5' });

  const loadAll = async () => {
    try {
      const [stu, crs, lec, reg, exm, res, comm, pub] = await Promise.all([
        apiFetch<{ students: StudentRecord[] }>(`/api/students?search=${encodeURIComponent(search)}&filterCampus=${filterCampus}`),
        apiFetch<{ courses: CourseRecord[] }>('/api/courses'),
        apiFetch<{ lecturers: LecturerRecord[] }>('/api/lecturers'),
        apiFetch<{ registrations: CourseRegistration[] }>('/api/registrations'),
        apiFetch<{ examinations: Examination[] }>('/api/examinations'),
        apiFetch<{ results: ExaminationResult[] }>('/api/results'),
        apiFetch<{ announcements: Announcement[] }>('/api/communication/overview'),
        fetch('/api/public/bootstrap').then((r) => r.json()),
      ]);
      setStudents(stu.students);
      setCourses(crs.courses);
      setLecturers(lec.lecturers);
      setRegistrations(reg.registrations);
      setExaminations(exm.examinations);
      setResults(res.results);
      setAnnouncements(comm.announcements);
      setProgrammes(pub.programmes || []);
      setNews(pub.news || []);
      setEvents(pub.events || []);
      setTestimonials(pub.testimonials || []);
      setUnivSettings(pub.universitySettings || null);

      if (stu.students.length && !regForm.studentId) {
        setRegForm((f) => ({ ...f, studentId: stu.students[0].studentId }));
      }
      if (crs.courses.length && !regForm.courseId) {
        setRegForm((f) => ({ ...f, courseId: crs.courses[0].id }));
        setExamForm((f) => ({ ...f, courseCode: crs.courses[0].courseCode }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load administrative records.');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [activeCampusId, filterCampus]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiFetch('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          ...studentForm,
          yearOfStudy: Number(studentForm.yearOfStudy),
          currentSemester: Number(studentForm.currentSemester),
        }),
      });
      setStudentForm({ studentId: '', firstName: '', middleName: '', lastName: '', email: '', phone: '', campusId: 'campus-a', programmeId: 'prog-cs', yearOfStudy: '1', currentSemester: '1' });
      setFeedback('Student registered and replicated across healthy campus nodes.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register student.');
    }
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setError('');
    setFeedback('');
    try {
      const expectedVer = Number(editVersionOverride || editingStudent.version);
      await apiFetch(`/api/students/${editingStudent.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          firstName: editingStudent.firstName,
          lastName: editingStudent.lastName,
          programmeId: editingStudent.programmeId,
          campusId: editingStudent.campusId,
          status: editingStudent.status,
          expectedVersion: expectedVer,
          sourceCampus: activeCampusId,
        }),
      });
      setEditingStudent(null);
      setFeedback(`Student record updated and synchronized across campuses.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Concurrent update rejected.');
    }
  };

  const handleSimulateOCCDemo = async (stu: StudentRecord) => {
    setError('');
    setFeedback('');
    const staleVersion = stu.version;
    try {
      // Step 1: Campus A commits new version
      await apiFetch(`/api/students/${stu.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          programmeId: stu.programmeId === 'prog-cs' ? 'prog-eng' : 'prog-cs',
          expectedVersion: staleVersion,
          sourceCampus: 'campus-a',
        }),
      });
      // Step 2: Campus B attempts stale write using previous version
      await apiFetch(`/api/students/${stu.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          campusId: 'campus-b',
          expectedVersion: staleVersion,
          sourceCampus: 'campus-b',
        }),
      });
    } catch (err) {
      setError(
        `OCC Conflict Demonstrated on ${stu.studentId}: ${err instanceof Error ? err.message : 'Stale version rejected.'}`,
      );
      await loadAll();
    }
  };

  const openHistory = async (stu: StudentRecord) => {
    const res = await apiFetch<{ history: Array<{ version: number; changedBy: string; campusId: string; summary: string; timestamp: string }> }>(
      `/api/students/${stu.id}/history`,
    );
    setHistoryModal({ studentId: stu.studentId, entries: res.history });
  };

  const handleExportCsv = async () => {
    const csv = await apiFetch<string>('/api/students/export/csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'duims-students-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const campusCounts = ['campus-a', 'campus-b', 'campus-c'].map((cid) => ({
    campus: cid.toUpperCase(),
    students: students.filter((s) => s.campusId === cid).length,
    courses: courses.filter((c) => c.campusId === cid).length,
  }));

  return (
    <PortalLayout title="University Administration Portal" subtitle={`Operating via node ${activeCampusId}`}>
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
              <p className="text-xs text-slate-500">Total Students</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{students.length}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Total Lecturers</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{lecturers.length}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Active Courses</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{courses.filter((c) => c.status === 'Active').length}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Examination Records</p>
              <p className="text-2xl font-bold text-[#064E3B] mt-1 tabular-nums">{results.length}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="font-bold text-base text-[#071D2C] mb-4">Campus Academic Distribution</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={campusCounts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="campus" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="students" name="Students" fill="#064E3B" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="courses" name="Courses" fill="#0AA66A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {section === 'students' && (
        <div className="space-y-6">
          {/* Register Student Form */}
          <form onSubmit={handleCreateStudent} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#064E3B]" /> Register New Student
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input required placeholder="Student ID (e.g. 2026099)" value={studentForm.studentId} onChange={(e) => setStudentForm({ ...studentForm, studentId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required placeholder="First Name" value={studentForm.firstName} onChange={(e) => setStudentForm({ ...studentForm, firstName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input placeholder="Middle Name" value={studentForm.middleName} onChange={(e) => setStudentForm({ ...studentForm, middleName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required placeholder="Last Name" value={studentForm.lastName} onChange={(e) => setStudentForm({ ...studentForm, lastName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required type="email" placeholder="Email Address" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input placeholder="Phone Number" value={studentForm.phone} onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <select value={studentForm.campusId} onChange={(e) => setStudentForm({ ...studentForm, campusId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                <option value="campus-a">Campus A</option>
                <option value="campus-b">Campus B</option>
                <option value="campus-c">Campus C</option>
              </select>
              <select value={studentForm.programmeId} onChange={(e) => setStudentForm({ ...studentForm, programmeId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32]">
              Register & Replicate Student
            </button>
          </form>

          {/* Search & Export Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void loadAll()}
                  placeholder="Search by student ID, name, or email..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <select value={filterCampus} onChange={(e) => setFilterCampus(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                <option value="all">All Campuses</option>
                <option value="campus-a">Campus A</option>
                <option value="campus-b">Campus B</option>
                <option value="campus-c">Campus C</option>
              </select>
              <button type="button" onClick={() => void loadAll()} className="px-3.5 py-2 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5" /> Search
              </button>
            </div>
            <button type="button" onClick={handleExportCsv} className="px-4 py-2 rounded-lg border border-[#064E3B] text-[#064E3B] text-xs font-semibold hover:bg-[#064E3B] hover:text-white inline-flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>

          {/* Edit Modal / Inline OCC Editor */}
          {editingStudent && (
            <form onSubmit={handleSaveStudentEdit} className="bg-amber-50/60 rounded-xl border border-amber-300 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[#071D2C]">
                  Edit Student {editingStudent.studentId} (Authoritative Version: v{editingStudent.version})
                </h3>
                <button type="button" onClick={() => setEditingStudent(null)} className="text-xs text-slate-500">Cancel</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <input value={editingStudent.firstName} onChange={(e) => setEditingStudent({ ...editingStudent, firstName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white" />
                <input value={editingStudent.lastName} onChange={(e) => setEditingStudent({ ...editingStudent, lastName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white" />
                <select value={editingStudent.programmeId} onChange={(e) => setEditingStudent({ ...editingStudent, programmeId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                  {programmes.map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
                <select value={editingStudent.status} onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value as StudentRecord['status'] })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                  <option>Active</option>
                  <option>Suspended</option>
                  <option>Graduated</option>
                  <option>Deferred</option>
                </select>
                <input
                  type="number"
                  value={editVersionOverride}
                  onChange={(e) => setEditVersionOverride(e.target.value)}
                  placeholder="Expected Version"
                  title="Modify to an older version number to test OCC conflict rejection"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white font-mono"
                />
              </div>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold">
                Commit Update (OCC Check)
              </button>
            </form>
          )}

          {/* Students Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Student ID</th>
                    <th className="px-5 py-3">Full Name</th>
                    <th className="px-5 py-3">Programme</th>
                    <th className="px-5 py-3">Campus</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Version</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-3.5 font-mono font-semibold text-[#064E3B]">{s.studentId}</td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#071D2C]">{s.firstName} {s.lastName}</p>
                        <p className="text-xs text-slate-500">{s.email}</p>
                      </td>
                      <td className="px-5 py-3.5">{s.programmeTitle}</td>
                      <td className="px-5 py-3.5">{s.campusId}</td>
                      <td className="px-5 py-3.5">{s.status}</td>
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums">v{s.version}</td>
                      <td className="px-5 py-3.5 space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStudent(s);
                            setEditVersionOverride(String(s.version));
                          }}
                          className="text-xs font-semibold text-[#064E3B] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openHistory(s)}
                          className="text-xs font-semibold text-slate-600 hover:underline inline-flex items-center gap-1"
                        >
                          <History className="w-3 h-3" /> History
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSimulateOCCDemo(s)}
                          className="text-xs font-semibold text-amber-700 hover:underline"
                        >
                          Test Conflict
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {historyModal && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[#071D2C]">Version History · {historyModal.studentId}</h3>
                <button type="button" onClick={() => setHistoryModal(null)} className="text-xs text-slate-500">Close</button>
              </div>
              <div className="space-y-2">
                {historyModal.entries.map((h, i) => (
                  <div key={i} className="p-3 rounded-lg bg-[#F5F8F6] text-xs flex justify-between">
                    <span><strong className="font-mono">v{h.version}</strong> · {h.summary} ({h.changedBy})</span>
                    <span className="text-slate-500 font-mono">{new Date(h.timestamp).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {section === 'courses' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                await apiFetch('/api/courses', { method: 'POST', body: JSON.stringify({ ...courseForm, creditHours: Number(courseForm.creditHours) }) });
                setCourseForm({ courseCode: '', courseName: '', creditHours: '3', campusId: 'campus-a', lecturerId: 'LEC-2026-01', programmeId: 'prog-cs' });
                setFeedback('Course created and replicated.');
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to create course.');
              }
            }}
            className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
          >
            <h2 className="font-bold text-base text-[#071D2C]">Create Academic Course</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <input required placeholder="Code (CCS 3301)" value={courseForm.courseCode} onChange={(e) => setCourseForm({ ...courseForm, courseCode: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required placeholder="Course Name" value={courseForm.courseName} onChange={(e) => setCourseForm({ ...courseForm, courseName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm sm:col-span-2" />
              <select value={courseForm.campusId} onChange={(e) => setCourseForm({ ...courseForm, campusId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                <option value="campus-a">Campus A</option>
                <option value="campus-b">Campus B</option>
                <option value="campus-c">Campus C</option>
              </select>
              <select value={courseForm.lecturerId} onChange={(e) => setCourseForm({ ...courseForm, lecturerId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                {lecturers.map((l) => (
                  <option key={l.id} value={l.lecturerId}>{l.firstName} {l.lastName}</option>
                ))}
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold">Add Course</button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Course Name</th>
                  <th className="px-5 py-3">Campus</th>
                  <th className="px-5 py-3">Lecturer</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-3.5 font-mono font-semibold text-[#064E3B]">{c.courseCode}</td>
                    <td className="px-5 py-3.5 font-medium">{c.courseName}</td>
                    <td className="px-5 py-3.5">{c.campusId}</td>
                    <td className="px-5 py-3.5 font-mono text-xs">{c.lecturerId || 'Unassigned'}</td>
                    <td className="px-5 py-3.5">{c.status}</td>
                    <td className="px-5 py-3.5">
                      {c.status === 'Active' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/courses/${c.id}`, { method: 'DELETE' });
                            await loadAll();
                          }}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Archive
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'lecturers' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                await apiFetch('/api/lecturers', { method: 'POST', body: JSON.stringify(lecturerForm) });
                setLecturerForm({ lecturerId: '', firstName: '', lastName: '', email: '', specialization: '', campusId: 'campus-a' });
                setFeedback('Lecturer added and synchronized.');
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to add lecturer.');
              }
            }}
            className="bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3"
          >
            <input required placeholder="Lecturer ID" value={lecturerForm.lecturerId} onChange={(e) => setLecturerForm({ ...lecturerForm, lecturerId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input required placeholder="First Name" value={lecturerForm.firstName} onChange={(e) => setLecturerForm({ ...lecturerForm, firstName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input required placeholder="Last Name" value={lecturerForm.lastName} onChange={(e) => setLecturerForm({ ...lecturerForm, lastName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input required type="email" placeholder="Email" value={lecturerForm.email} onChange={(e) => setLecturerForm({ ...lecturerForm, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input placeholder="Specialization" value={lecturerForm.specialization} onChange={(e) => setLecturerForm({ ...lecturerForm, specialization: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold">Add Lecturer</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Specialization</th>
                  <th className="px-5 py-3">Campus</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lecturers.map((l) => (
                  <tr key={l.id}>
                    <td className="px-5 py-3.5 font-mono text-[#064E3B]">{l.lecturerId}</td>
                    <td className="px-5 py-3.5 font-medium">{l.firstName} {l.lastName}</td>
                    <td className="px-5 py-3.5">{l.specialization}</td>
                    <td className="px-5 py-3.5">{l.campusId}</td>
                    <td className="px-5 py-3.5">{l.employmentStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'registrations' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                await apiFetch('/api/registrations', { method: 'POST', body: JSON.stringify(regForm) });
                setFeedback('Student registered for course.');
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Registration failed.');
              }
            }}
            className="bg-white rounded-xl border border-slate-200 p-6 flex flex-wrap gap-3 items-center"
          >
            <select value={regForm.studentId} onChange={(e) => setRegForm({ ...regForm, studentId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
              {students.map((s) => (
                <option key={s.id} value={s.studentId}>{s.studentId} · {s.firstName} {s.lastName}</option>
              ))}
            </select>
            <select value={regForm.courseId} onChange={(e) => setRegForm({ ...regForm, courseId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.courseCode} · {c.courseName}</option>
              ))}
            </select>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold">Register Student in Course</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-5 py-3">Student ID</th>
                  <th className="px-5 py-3">Course Code</th>
                  <th className="px-5 py-3">Campus</th>
                  <th className="px-5 py-3">Academic Year</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registrations.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3.5 font-mono">{r.studentId}</td>
                    <td className="px-5 py-3.5 font-mono text-[#064E3B]">{r.courseCode}</td>
                    <td className="px-5 py-3.5">{r.campusId}</td>
                    <td className="px-5 py-3.5 tabular-nums">{r.academicYear}</td>
                    <td className="px-5 py-3.5">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'examinations' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/examinations', { method: 'POST', body: JSON.stringify(examForm) });
              setExamForm({ examCode: '', title: '', courseCode: courses[0]?.courseCode || '', examType: 'Final Exam', examDate: '2026-12-20', campusId: 'campus-a' });
              setFeedback('Examination scheduled.');
              await loadAll();
            }}
            className="bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-5 gap-3"
          >
            <input required placeholder="Exam Code" value={examForm.examCode} onChange={(e) => setExamForm({ ...examForm, examCode: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input required placeholder="Examination Title" value={examForm.title} onChange={(e) => setExamForm({ ...examForm, title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <select value={examForm.courseCode} onChange={(e) => setExamForm({ ...examForm, courseCode: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
              {courses.map((c) => <option key={c.id} value={c.courseCode}>{c.courseCode}</option>)}
            </select>
            <input type="date" value={examForm.examDate} onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold">Schedule Exam</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr><th className="px-5 py-3">Code</th><th className="px-5 py-3">Title</th><th className="px-5 py-3">Course</th><th className="px-5 py-3">Date</th><th className="px-5 py-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {examinations.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-5 py-3.5 font-mono text-[#064E3B]">{ex.examCode}</td>
                    <td className="px-5 py-3.5">{ex.title}</td>
                    <td className="px-5 py-3.5 font-mono">{ex.courseCode}</td>
                    <td className="px-5 py-3.5 tabular-nums">{ex.examDate}</td>
                    <td className="px-5 py-3.5">{ex.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'results' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-bold text-base text-[#071D2C]">Examination Results Approval & Publication</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-5 py-3">Result ID</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Marks</th>
                  <th className="px-5 py-3">Grade</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3.5 font-mono text-xs">{r.resultId}</td>
                    <td className="px-5 py-3.5 font-mono">{r.studentId}</td>
                    <td className="px-5 py-3.5 font-mono">{r.courseCode}</td>
                    <td className="px-5 py-3.5 tabular-nums">{r.marksObtained}/{r.maxMarks}</td>
                    <td className="px-5 py-3.5 font-bold">{r.grade}</td>
                    <td className="px-5 py-3.5 font-semibold">{r.publicationStatus}</td>
                    <td className="px-5 py-3.5 space-x-2">
                      {r.publicationStatus === 'Draft' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/results/${r.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({ publicationStatus: 'Approved', expectedVersion: r.version }),
                            });
                            setFeedback(`Approved ${r.resultId}.`);
                            await loadAll();
                          }}
                          className="text-xs font-semibold text-amber-700 hover:underline"
                        >
                          Approve
                        </button>
                      )}
                      {r.publicationStatus !== 'Published' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/results/${r.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({ publicationStatus: 'Published', expectedVersion: r.version }),
                            });
                            setFeedback(`Published ${r.resultId} to student portal.`);
                            await loadAll();
                          }}
                          className="text-xs font-semibold text-[#064E3B] hover:underline"
                        >
                          Publish
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'announcements' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/announcements', { method: 'POST', body: JSON.stringify(annForm) });
              setAnnForm({ title: '', message: '', audience: 'All', campusId: 'all' });
              setFeedback('Announcement published.');
              await loadAll();
            }}
            className="bg-white rounded-xl border border-slate-200 p-6 space-y-3"
          >
            <h2 className="font-bold text-base text-[#071D2C]">Publish University Announcement</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required placeholder="Headline" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <select value={annForm.audience} onChange={(e) => setAnnForm({ ...annForm, audience: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                <option>All</option><option>Students</option><option>Lecturers</option><option>Administrators</option>
              </select>
              <select value={annForm.campusId} onChange={(e) => setAnnForm({ ...annForm, campusId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                <option value="all">All Campuses</option><option value="campus-a">Campus A</option><option value="campus-b">Campus B</option><option value="campus-c">Campus C</option>
              </select>
            </div>
            <textarea required rows={3} placeholder="Announcement message..." value={annForm.message} onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold">Publish Announcement</button>
          </form>

          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="font-bold text-sm text-[#071D2C]">{a.title}</p>
                <p className="text-xs text-slate-600 mt-1">{a.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'content' && (
        <div className="space-y-6">
          {/* University Identity Settings */}
          {univSettings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/content/university', { method: 'PUT', body: JSON.stringify(univSettings) });
                setFeedback('Public university homepage identity and statistics updated.');
                await loadAll();
              }}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
            >
              <h2 className="font-bold text-base text-[#071D2C]">Public University Identity & Statistics</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">University Name</label>
                  <input value={univSettings.universityName} onChange={(e) => setUnivSettings({ ...univSettings, universityName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Contact Email</label>
                  <input value={univSettings.contactEmail} onChange={(e) => setUnivSettings({ ...univSettings, contactEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Students Enrolled Stat</label>
                  <input value={univSettings.stats.studentsCount} onChange={(e) => setUnivSettings({ ...univSettings, stats: { ...univSettings.stats, studentsCount: e.target.value } })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
              </div>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold">Save Public Website Settings</button>
            </form>
          )}

          {/* Publish News & Add Programme */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/content/news', { method: 'POST', body: JSON.stringify(newsForm) });
                setNewsForm({ title: '', summary: '', category: 'Academics', campusId: 'campus-a' });
                setFeedback('News article published to public website.');
                await loadAll();
              }}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-3"
            >
              <h3 className="font-bold text-sm text-[#071D2C]">Publish News Article</h3>
              <input required placeholder="Headline" value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <textarea required rows={2} placeholder="Short summary" value={newsForm.summary} onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold">Publish News</button>
              <div className="pt-3 border-t border-slate-100 space-y-2">
                {news.map((n) => (
                  <div key={n.id} className="flex items-center justify-between text-xs">
                    <span className="truncate pr-2">{n.title}</span>
                    <button type="button" onClick={async () => { await apiFetch(`/api/content/news/${n.id}`, { method: 'DELETE' }); await loadAll(); }} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/content/programmes', { method: 'POST', body: JSON.stringify({ ...progForm, durationYears: Number(progForm.durationYears) }) });
                setProgForm({ code: '', title: '', level: 'Undergraduate', description: '', durationYears: '4' });
                setFeedback('Academic programme added to public website.');
                await loadAll();
              }}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-3"
            >
              <h3 className="font-bold text-sm text-[#071D2C]">Add Public Academic Programme</h3>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Code (BSC-AI)" value={progForm.code} onChange={(e) => setProgForm({ ...progForm, code: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                <select value={progForm.level} onChange={(e) => setProgForm({ ...progForm, level: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                  <option>Undergraduate</option><option>Postgraduate</option><option>Diploma & Certificate</option><option>Online Learning</option>
                </select>
              </div>
              <input required placeholder="Programme Title" value={progForm.title} onChange={(e) => setProgForm({ ...progForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <textarea required rows={2} placeholder="Description" value={progForm.description} onChange={(e) => setProgForm({ ...progForm, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold">Create Programme</button>
              <div className="pt-3 border-t border-slate-100 space-y-2">
                {programmes.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span className="truncate pr-2">{p.title} ({p.level})</span>
                    <button type="button" onClick={async () => { await apiFetch(`/api/content/programmes/${p.id}`, { method: 'DELETE' }); await loadAll(); }} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </form>
          </div>

          {/* Events & Testimonials */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/content/events', { method: 'POST', body: JSON.stringify(eventForm) });
                setEventForm({ title: '', description: '', eventDate: '2027-01-20', location: 'Campus A Main Hall' });
                setFeedback('Event added.');
                await loadAll();
              }}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-3"
            >
              <h3 className="font-bold text-sm text-[#071D2C]">Add Upcoming Event</h3>
              <input required placeholder="Event Title" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={eventForm.eventDate} onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                <input placeholder="Location" value={eventForm.location} onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold">Publish Event</button>
              <div className="pt-2 space-y-1">
                {events.map((ev) => (
                  <div key={ev.id} className="flex justify-between text-xs">
                    <span>{ev.title} ({ev.eventDate})</span>
                    <button type="button" onClick={async () => { await apiFetch(`/api/content/events/${ev.id}`, { method: 'DELETE' }); await loadAll(); }} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/content/testimonials', { method: 'POST', body: JSON.stringify({ ...testForm, rating: Number(testForm.rating) }) });
                setTestForm({ studentName: '', programme: '', quote: '', rating: '5' });
                setFeedback('Testimonial added.');
                await loadAll();
              }}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-3"
            >
              <h3 className="font-bold text-sm text-[#071D2C]">Add Student Testimonial</h3>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Student Name" value={testForm.studentName} onChange={(e) => setTestForm({ ...testForm, studentName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                <input required placeholder="Programme" value={testForm.programme} onChange={(e) => setTestForm({ ...testForm, programme: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <textarea required rows={2} placeholder="Testimonial quote" value={testForm.quote} onChange={(e) => setTestForm({ ...testForm, quote: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold">Add Testimonial</button>
              <div className="pt-2 space-y-1">
                {testimonials.map((t) => (
                  <div key={t.id} className="flex justify-between text-xs">
                    <span>{t.studentName} · {t.programme}</span>
                    <button type="button" onClick={async () => { await apiFetch(`/api/content/testimonials/${t.id}`, { method: 'DELETE' }); await loadAll(); }} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </form>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
