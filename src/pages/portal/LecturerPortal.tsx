import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BookOpen, CheckCircle2, ClipboardCheck, Plus } from 'lucide-react';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { CourseRecord, Examination, ExaminationResult, StudentRecord } from '../../shared/types.ts';

export function LecturerPortal({ section }: { section: 'dashboard' | 'courses' | 'students' | 'examinations' | 'results' }) {
  const { user, apiFetch, activeCampusId } = useAuth();
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [exams, setExams] = useState<Examination[]>([]);
  const [results, setResults] = useState<ExaminationResult[]>([]);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [markForm, setMarkForm] = useState({
    studentId: '',
    courseCode: '',
    examType: 'Final Exam',
    marksObtained: '75',
    maxMarks: '100',
  });

  const loadData = async () => {
    try {
      const [crsRes, stuRes, exmRes, resRes] = await Promise.all([
        apiFetch<{ courses: CourseRecord[] }>('/api/courses'),
        apiFetch<{ students: StudentRecord[] }>('/api/students'),
        apiFetch<{ examinations: Examination[] }>('/api/examinations'),
        apiFetch<{ results: ExaminationResult[] }>('/api/results'),
      ]);
      const myCourses = crsRes.courses.filter(
        (c) => !user?.linkedEntityId || c.lecturerId === user.linkedEntityId,
      );
      setCourses(myCourses);
      setStudents(stuRes.students);
      setExams(exmRes.examinations);
      setResults(resRes.results);
      if (myCourses.length && !markForm.courseCode) {
        setMarkForm((f) => ({ ...f, courseCode: myCourses[0].courseCode }));
      }
      if (stuRes.students.length && !markForm.studentId) {
        setMarkForm((f) => ({ ...f, studentId: stuRes.students[0].studentId }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lecturer data.');
    }
  };

  useEffect(() => {
    void loadData();
  }, [activeCampusId]);

  const handleSubmitMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiFetch('/api/results', {
        method: 'POST',
        body: JSON.stringify({
          ...markForm,
          marksObtained: Number(markForm.marksObtained),
          maxMarks: Number(markForm.maxMarks),
        }),
      });
      setFeedback('Examination marks entered as Draft and queued for replication.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Marks entry failed.');
    }
  };

  const handleUpdateScore = async (resItem: ExaminationResult, newScore: number) => {
    setError('');
    setFeedback('');
    try {
      await apiFetch(`/api/results/${resItem.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          marksObtained: newScore,
          expectedVersion: resItem.version,
        }),
      });
      setFeedback(`Updated marks for ${resItem.studentId} (${resItem.courseCode}).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update marks.');
    }
  };

  const pendingDrafts = results.filter((r) => r.publicationStatus === 'Draft').length;

  return (
    <PortalLayout title="Lecturer Academic Portal" subtitle={`Connected via ${activeCampusId} · Authorized Teaching Scope`}>
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {feedback}
        </div>
      )}
      {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      {section === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Assigned Courses</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{courses.length}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Authorized Students</p>
              <p className="text-2xl font-bold text-[#071D2C] mt-1 tabular-nums">{students.length}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Pending Draft Submissions</p>
              <p className="text-2xl font-bold text-[#064E3B] mt-1 tabular-nums">{pendingDrafts}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="font-bold text-base text-[#071D2C] mb-4">Course Score Distribution</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={results.map((r) => ({ label: `${r.studentId} (${r.courseCode})`, marks: r.marksObtained }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="marks" fill="#0AA66A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {section === 'courses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {courses.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-6 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[#064E3B]">{c.courseCode}</span>
                <span className="text-xs text-slate-500">{c.campusId} · {c.creditHours} Credits</span>
              </div>
              <h3 className="font-bold text-lg text-[#071D2C] flex items-center gap-2"><BookOpen className="w-4 h-4 text-[#0AA66A]" />{c.courseName}</h3>
              <p className="text-sm text-slate-600">{c.description}</p>
            </div>
          ))}
        </div>
      )}

      {section === 'students' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-bold text-base text-[#071D2C]">Enrolled Student Roster</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-6 py-3">Student ID</th>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Programme</th>
                  <th className="px-6 py-3">Campus</th>
                  <th className="px-6 py-3">Year</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id}>
                    <td className="px-6 py-3.5 font-mono font-semibold text-[#064E3B]">{s.studentId}</td>
                    <td className="px-6 py-3.5">{s.firstName} {s.lastName}</td>
                    <td className="px-6 py-3.5">{s.programmeTitle}</td>
                    <td className="px-6 py-3.5">{s.campusId}</td>
                    <td className="px-6 py-3.5 tabular-nums">Year {s.yearOfStudy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'examinations' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-bold text-base text-[#071D2C]">Scheduled Examinations</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                <tr>
                  <th className="px-6 py-3">Code</th>
                  <th className="px-6 py-3">Title</th>
                  <th className="px-6 py-3">Course</th>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exams.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-6 py-3.5 font-mono text-[#064E3B]">{ex.examCode}</td>
                    <td className="px-6 py-3.5 font-medium">{ex.title}</td>
                    <td className="px-6 py-3.5 font-mono">{ex.courseCode}</td>
                    <td className="px-6 py-3.5 tabular-nums">{ex.examDate}</td>
                    <td className="px-6 py-3.5">{ex.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'results' && (
        <div className="space-y-6">
          <form onSubmit={handleSubmitMarks} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#064E3B]" /> Enter Examination Marks
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <select
                value={markForm.studentId}
                onChange={(e) => setMarkForm({ ...markForm, studentId: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.studentId}>{s.studentId} ({s.firstName} {s.lastName})</option>
                ))}
              </select>
              <select
                value={markForm.courseCode}
                onChange={(e) => setMarkForm({ ...markForm, courseCode: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.courseCode}>{c.courseCode}</option>
                ))}
              </select>
              <select
                value={markForm.examType}
                onChange={(e) => setMarkForm({ ...markForm, examType: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option>Final Exam</option>
                <option>Midterm</option>
                <option>Practical</option>
                <option>Assignment</option>
              </select>
              <input
                type="number"
                min={0}
                max={100}
                value={markForm.marksObtained}
                onChange={(e) => setMarkForm({ ...markForm, marksObtained: e.target.value })}
                placeholder="Marks"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32]">
                Submit Draft Marks
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="font-bold text-base text-[#071D2C] flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#064E3B]" /> Course Examination Results
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F5F8F6] text-xs text-slate-600">
                  <tr>
                    <th className="px-6 py-3">Student</th>
                    <th className="px-6 py-3">Course</th>
                    <th className="px-6 py-3">Marks</th>
                    <th className="px-6 py-3">Grade</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.map((r) => (
                    <tr key={r.id}>
                      <td className="px-6 py-3.5 font-mono">{r.studentId}</td>
                      <td className="px-6 py-3.5 font-mono">{r.courseCode}</td>
                      <td className="px-6 py-3.5 tabular-nums">{r.marksObtained}/{r.maxMarks}</td>
                      <td className="px-6 py-3.5 font-bold">{r.grade}</td>
                      <td className="px-6 py-3.5">{r.publicationStatus}</td>
                      <td className="px-6 py-3.5">
                        {r.publicationStatus !== 'Published' ? (
                          <button
                            type="button"
                            onClick={() => handleUpdateScore(r, Math.min(100, r.marksObtained + 2))}
                            className="text-xs font-semibold text-[#064E3B] hover:underline"
                          >
                            +2 Bonus Adjust (v{r.version})
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Locked (Published)</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
