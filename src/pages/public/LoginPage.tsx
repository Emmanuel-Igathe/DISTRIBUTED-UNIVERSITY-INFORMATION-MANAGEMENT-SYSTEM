import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Lock, Mail, Shield, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { PublicNavbar } from '../../components/PublicLayout.tsx';

const DEMO_ROLES = [
  { label: 'Student', email: 'student@antixor.edu', campus: 'Campus A (Jane Wambui · 2026001)' },
  { label: 'Lecturer', email: 'lecturer@antixor.edu', campus: 'Campus B (Dr. Patric Kitheka)' },
  { label: 'University Admin', email: 'admin@antixor.edu', campus: 'Campus A (Registrar)' },
  { label: 'System Admin', email: 'sysadmin@antixor.edu', campus: 'All Campuses (Infrastructure)' },
];

export default function LoginPage() {
  const { loginWithCredentials, loginWithGoogle, getDashboardHome } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetForm, setResetForm] = useState({ email: '', currentPassword: '', newPassword: '' });
  const [resetStatus, setResetStatus] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const loggedUser = await loginWithCredentials(identifier, password);
      navigate(getDashboardHome(loggedUser.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const loggedUser = await loginWithGoogle();
      navigate(getDashboardHome(loggedUser.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetStatus('');
    const resp = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(resetForm),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setResetStatus(data.error || 'Reset failed.');
    } else {
      setResetStatus('Password updated securely. You may now log in.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8F6] flex flex-col">
      <PublicNavbar />

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-lg">
          {/* Left Panel */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#003F32] to-[#071D2C] text-white p-8 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-10 h-10 rounded-lg bg-[#0AA66A] flex items-center justify-center">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight">University Authentication Service</h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Sign in to access role-protected academic portals, distributed campus synchronization controls, and examination services.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 space-y-3">
              <p className="text-xs font-semibold text-emerald-300 uppercase tracking-wider">
                Demonstration Role Accounts
              </p>
              <p className="text-[11px] text-slate-300">
                Select a role to prefill its demonstration email (passcode: <span className="font-mono text-white">CampusDemo2026!</span>):
              </p>
              <div className="space-y-1.5">
                {DEMO_ROLES.map((demo) => (
                  <button
                    key={demo.email}
                    type="button"
                    onClick={() => {
                      setIdentifier(demo.email);
                      setPassword('CampusDemo2026!');
                      setError('');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 transition-colors flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-semibold text-white">{demo.label}</p>
                      <p className="text-[11px] text-slate-300">{demo.campus}</p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-300" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Form */}
          <div className="lg:col-span-7 p-8 sm:p-10 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#071D2C]">Sign In to Your Portal</h2>
              <p className="text-sm text-slate-500 mt-1">Authenticate using campus credentials or institutional Google SSO.</p>
            </div>

            {error && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#071D2C] flex items-center justify-center gap-2 transition-colors"
            >
              <KeyRound className="w-4 h-4 text-[#064E3B]" />
              Continue with Google Institutional SSO
            </button>

            <div className="relative flex items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="px-3 text-xs text-slate-400">or sign in with campus credentials</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Username or Institutional Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="student@antixor.edu or 2026001"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0AA66A]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-600">Password</label>
                  <button
                    type="button"
                    onClick={() => setResetOpen((v) => !v)}
                    className="text-xs font-semibold text-[#064E3B] hover:underline"
                  >
                    Reset Password
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0AA66A]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32] transition-colors disabled:opacity-60"
              >
                {loading ? 'Verifying Credentials...' : 'Access Portal'}
              </button>
            </form>

            {resetOpen && (
              <form onSubmit={handlePasswordReset} className="p-4 rounded-xl bg-[#F5F8F6] border border-slate-200 space-y-3">
                <p className="text-xs font-bold text-[#071D2C]">Self-Service Password Reset</p>
                <input
                  required
                  type="email"
                  placeholder="Account email"
                  value={resetForm.email}
                  onChange={(e) => setResetForm({ ...resetForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                />
                <input
                  required
                  type="password"
                  placeholder="Current password"
                  value={resetForm.currentPassword}
                  onChange={(e) => setResetForm({ ...resetForm, currentPassword: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                />
                <input
                  required
                  type="password"
                  placeholder="New password (min 8 characters)"
                  value={resetForm.newPassword}
                  onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                />
                {resetStatus && (
                  <p className="text-xs text-[#064E3B] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {resetStatus}
                  </p>
                )}
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold">
                  Update Password
                </button>
              </form>
            )}

            <p className="text-xs text-slate-500 text-center">
              Prospective student? <Link to="/apply" className="font-semibold text-[#064E3B] hover:underline">Apply for Admission</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
