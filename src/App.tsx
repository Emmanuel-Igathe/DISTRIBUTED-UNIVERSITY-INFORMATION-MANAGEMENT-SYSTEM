import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import HomePage from './pages/public/HomePage.tsx';
import LoginPage from './pages/public/LoginPage.tsx';
import {
  AboutPage,
  AdmissionsApplyPage,
  CampusesPage,
  ContactPage,
  EventsPage,
  NewsDetailPage,
  NewsListPage,
  ProgrammeDetailPage,
  ProgrammesPage,
} from './pages/public/PublicPages.tsx';
import { StudentPortal } from './pages/portal/StudentPortal.tsx';
import { LecturerPortal } from './pages/portal/LecturerPortal.tsx';
import { AdminPortal } from './pages/portal/AdminPortal.tsx';
import { SystemPortal } from './pages/portal/SystemPortal.tsx';
import type { UserRole } from './shared/types.ts';

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, authLoading, getDashboardHome } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8F6] text-sm text-slate-600">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8F6] p-6">
        <div className="bg-white rounded-2xl border border-red-200 p-8 max-w-md w-full text-center space-y-4">
          <h1 className="text-xl font-bold text-[#071D2C]">403 · Access Restricted</h1>
          <p className="text-sm text-slate-600">
            Your role (<span className="font-mono">{user.role}</span>) is not authorized to view this route.
          </p>
          <Navigate to={getDashboardHome(user.role)} replace />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Website Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/programmes" element={<ProgrammesPage />} />
          <Route path="/programmes/:id" element={<ProgrammeDetailPage />} />
          <Route path="/admissions" element={<AdmissionsApplyPage />} />
          <Route path="/apply" element={<AdmissionsApplyPage />} />
          <Route path="/campuses" element={<CampusesPage />} />
          <Route path="/news" element={<NewsListPage />} />
          <Route path="/news/:id" element={<NewsDetailPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Student Portal Routes */}
          <Route path="/student/dashboard" element={<ProtectedRoute allowedRoles={['student']}><StudentPortal section="dashboard" /></ProtectedRoute>} />
          <Route path="/student/profile" element={<ProtectedRoute allowedRoles={['student']}><StudentPortal section="profile" /></ProtectedRoute>} />
          <Route path="/student/courses" element={<ProtectedRoute allowedRoles={['student']}><StudentPortal section="courses" /></ProtectedRoute>} />
          <Route path="/student/results" element={<ProtectedRoute allowedRoles={['student']}><StudentPortal section="results" /></ProtectedRoute>} />
          <Route path="/student/announcements" element={<ProtectedRoute allowedRoles={['student']}><StudentPortal section="announcements" /></ProtectedRoute>} />

          {/* Lecturer Portal Routes */}
          <Route path="/lecturer/dashboard" element={<ProtectedRoute allowedRoles={['lecturer']}><LecturerPortal section="dashboard" /></ProtectedRoute>} />
          <Route path="/lecturer/courses" element={<ProtectedRoute allowedRoles={['lecturer']}><LecturerPortal section="courses" /></ProtectedRoute>} />
          <Route path="/lecturer/students" element={<ProtectedRoute allowedRoles={['lecturer']}><LecturerPortal section="students" /></ProtectedRoute>} />
          <Route path="/lecturer/examinations" element={<ProtectedRoute allowedRoles={['lecturer']}><LecturerPortal section="examinations" /></ProtectedRoute>} />
          <Route path="/lecturer/results" element={<ProtectedRoute allowedRoles={['lecturer']}><LecturerPortal section="results" /></ProtectedRoute>} />

          {/* University Administrator Routes */}
          <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="dashboard" /></ProtectedRoute>} />
          <Route path="/admin/students" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="students" /></ProtectedRoute>} />
          <Route path="/admin/courses" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="courses" /></ProtectedRoute>} />
          <Route path="/admin/lecturers" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="lecturers" /></ProtectedRoute>} />
          <Route path="/admin/registrations" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="registrations" /></ProtectedRoute>} />
          <Route path="/admin/examinations" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="examinations" /></ProtectedRoute>} />
          <Route path="/admin/results" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="results" /></ProtectedRoute>} />
          <Route path="/admin/announcements" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="announcements" /></ProtectedRoute>} />
          <Route path="/admin/content" element={<ProtectedRoute allowedRoles={['university_admin', 'system_admin']}><AdminPortal section="content" /></ProtectedRoute>} />

          {/* System Administrator Routes */}
          <Route path="/system/dashboard" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="dashboard" /></ProtectedRoute>} />
          <Route path="/system/campuses" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="campuses" /></ProtectedRoute>} />
          <Route path="/system/servers" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="servers" /></ProtectedRoute>} />
          <Route path="/system/replication" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="replication" /></ProtectedRoute>} />
          <Route path="/system/synchronization" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="synchronization" /></ProtectedRoute>} />
          <Route path="/system/conflicts" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="conflicts" /></ProtectedRoute>} />
          <Route path="/system/failures" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="failures" /></ProtectedRoute>} />
          <Route path="/system/recovery" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="recovery" /></ProtectedRoute>} />
          <Route path="/system/users" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="users" /></ProtectedRoute>} />
          <Route path="/system/roles" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="roles" /></ProtectedRoute>} />
          <Route path="/system/audit-logs" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="audit-logs" /></ProtectedRoute>} />
          <Route path="/system/backups" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="backups" /></ProtectedRoute>} />
          <Route path="/system/performance" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="performance" /></ProtectedRoute>} />
          <Route path="/system/settings" element={<ProtectedRoute allowedRoles={['system_admin']}><SystemPortal section="settings" /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
