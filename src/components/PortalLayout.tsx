import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Archive,
  Bell,
  BookOpen,
  Building2,
  ClipboardCheck,
  Database,
  FileText,
  Globe,
  GraduationCap,
  HardDriveDownload,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  RefreshCw,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { NotificationItem, UserRole } from '../shared/types.ts';

interface NavSection {
  title: string;
  items: Array<{ label: string; to: string; icon: React.ComponentType<{ className?: string }> }>;
}

function getNavigationForRole(role: UserRole): NavSection[] {
  if (role === 'student') {
    return [
      {
        title: 'Overview',
        items: [{ label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboard }],
      },
      {
        title: 'Academic Portal',
        items: [
          { label: 'My Profile', to: '/student/profile', icon: UserCheck },
          { label: 'Registered Courses', to: '/student/courses', icon: BookOpen },
          { label: 'Examination Results', to: '/student/results', icon: ClipboardCheck },
          { label: 'Announcements', to: '/student/announcements', icon: Megaphone },
        ],
      },
    ];
  }

  if (role === 'lecturer') {
    return [
      {
        title: 'Overview',
        items: [{ label: 'Dashboard', to: '/lecturer/dashboard', icon: LayoutDashboard }],
      },
      {
        title: 'Teaching & Grading',
        items: [
          { label: 'Assigned Courses', to: '/lecturer/courses', icon: BookOpen },
          { label: 'Course Students', to: '/lecturer/students', icon: GraduationCap },
          { label: 'Examinations', to: '/lecturer/examinations', icon: FileText },
          { label: 'Marks & Results', to: '/lecturer/results', icon: ClipboardCheck },
        ],
      },
    ];
  }

  if (role === 'university_admin') {
    return [
      {
        title: 'Overview',
        items: [{ label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard }],
      },
      {
        title: 'Academic Management',
        items: [
          { label: 'Students', to: '/admin/students', icon: GraduationCap },
          { label: 'Courses', to: '/admin/courses', icon: BookOpen },
          { label: 'Lecturers', to: '/admin/lecturers', icon: Users },
          { label: 'Course Registration', to: '/admin/registrations', icon: UserCheck },
          { label: 'Examinations', to: '/admin/examinations', icon: FileText },
          { label: 'Results & Publishing', to: '/admin/results', icon: ClipboardCheck },
        ],
      },
      {
        title: 'Communication & CMS',
        items: [
          { label: 'Announcements', to: '/admin/announcements', icon: Megaphone },
          { label: 'Website Content', to: '/admin/content', icon: Globe },
        ],
      },
    ];
  }

  // system_admin
  return [
    {
      title: 'Overview',
      items: [{ label: 'System Dashboard', to: '/system/dashboard', icon: LayoutDashboard }],
    },
    {
      title: 'Distributed System',
      items: [
        { label: 'Campuses', to: '/system/campuses', icon: Building2 },
        { label: 'Campus Servers', to: '/system/servers', icon: Server },
        { label: 'Data Replication', to: '/system/replication', icon: Database },
        { label: 'Synchronization', to: '/system/synchronization', icon: RefreshCw },
        { label: 'Conflict Management', to: '/system/conflicts', icon: AlertTriangle },
        { label: 'Failure Simulation', to: '/system/failures', icon: ShieldAlert },
        { label: 'Recovery Management', to: '/system/recovery', icon: Archive },
      ],
    },
    {
      title: 'System Administration',
      items: [
        { label: 'User Management', to: '/system/users', icon: Users },
        { label: 'Roles & Permissions', to: '/system/roles', icon: Shield },
        { label: 'Audit Logs', to: '/system/audit-logs', icon: FileText },
        { label: 'Backup Management', to: '/system/backups', icon: HardDriveDownload },
        { label: 'Performance Metrics', to: '/system/performance', icon: Activity },
        { label: 'System Settings', to: '/system/settings', icon: Settings },
      ],
    },
    {
      title: 'Academic & Content',
      items: [
        { label: 'Students', to: '/admin/students', icon: GraduationCap },
        { label: 'Courses', to: '/admin/courses', icon: BookOpen },
        { label: 'Results & Publishing', to: '/admin/results', icon: ClipboardCheck },
        { label: 'Website Content', to: '/admin/content', icon: Globe },
      ],
    },
  ];
}

export function PortalLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { user, logout, activeCampusId, setActiveCampusId, apiFetch } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    apiFetch<{ notifications: NotificationItem[] }>('/api/communication/overview')
      .then((res) => setNotifications(res.notifications || []))
      .catch(() => {});
  }, [user, apiFetch, location.pathname]);

  if (!user) return null;
  const sections = getNavigationForRole(user.role);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F5F8F6] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#071D2C] text-slate-200 flex flex-col transition-transform lg:translate-x-0 lg:static lg:shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap">
            <div className="w-8 h-8 rounded-lg bg-[#0AA66A] text-white flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-sm text-white">Antixor DUIMS</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {sections.map((section) => (
            <div key={section.title}>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {section.title}
              </p>
              <nav className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-[#064E3B] text-white'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-white/10 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/10 transition-colors"
          >
            <Globe className="w-4 h-4" />
            Public University Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-red-300 hover:bg-red-500/15 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 truncate">
                Portal · {user.role.replace('_', ' ')}
              </p>
              <h1 className="font-display font-bold text-base sm:text-lg text-[#071D2C] truncate">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Active Campus Node Selector */}
            <div className="hidden sm:flex items-center gap-2">
              <label htmlFor="active-campus-node" className="text-xs text-slate-500 whitespace-nowrap">
                Node:
              </label>
              <select
                id="active-campus-node"
                value={activeCampusId}
                onChange={(e) => setActiveCampusId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F5F8F6] text-xs font-semibold text-[#064E3B]"
              >
                <option value="campus-a">Campus A (Nairobi)</option>
                <option value="campus-b">Campus B (Mombasa)</option>
                <option value="campus-c">Campus C (Kisumu)</option>
              </select>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 relative"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0AA66A] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {Math.min(9, notifications.length)}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-xl p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#071D2C]">System & Academic Notifications</p>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-slate-400">
                      Close
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.slice(0, 6).map((n) => (
                      <div key={n.id} className="p-2.5 rounded-lg bg-[#F5F8F6] border border-slate-100">
                        <p className="text-xs font-semibold text-[#071D2C]">{n.title}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden md:block text-right">
              <p className="text-xs font-semibold text-[#071D2C] truncate max-w-[160px]">{user.displayName}</p>
              <p className="text-[11px] text-slate-500 truncate max-w-[160px]">{user.email}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {subtitle && <p className="text-sm text-slate-600">{subtitle}</p>}
          {children}
        </main>
      </div>
    </div>
  );
}
