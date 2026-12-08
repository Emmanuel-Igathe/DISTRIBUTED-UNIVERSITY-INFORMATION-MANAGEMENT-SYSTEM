import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, Shield, X, ArrowRight, Phone, Mail, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { Campus, NewsArticle, Programme, Testimonial, UniversityEvent, UniversitySettings } from '../shared/types.ts';

export interface PublicBootstrapData {
  universitySettings: UniversitySettings;
  campuses: Campus[];
  campusServers: Array<{
    campusId: string;
    campusName: string;
    serverStatus: string;
    databaseStatus: string;
  }>;
  programmes: Programme[];
  news: NewsArticle[];
  events: UniversityEvent[];
  testimonials: Testimonial[];
}

export function usePublicBootstrap() {
  const [data, setData] = useState<PublicBootstrapData | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    try {
      const resp = await fetch('/api/public/bootstrap');
      if (resp.ok) {
        setData(await resp.json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  return { data, loading, reload };
}

export function PublicNavbar({ universityName }: { universityName?: string }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { user, getDashboardHome } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/programmes?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'Programmes', to: '/programmes' },
    { label: 'Admissions', to: '/admissions' },
    { label: 'Campuses', to: '/campuses' },
    { label: 'About Us', to: '/about' },
    { label: 'News', to: '/news' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-9 h-9 rounded-lg bg-[#064E3B] text-white flex items-center justify-center shadow-sm">
            <Shield className="w-5 h-5" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-[#071D2C]">
            {universityName || 'Antixor University'}
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-6">
          {navLinks.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-[#064E3B] font-semibold' : 'text-slate-600 hover:text-[#064E3B]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search programmes"
            className="p-2 text-slate-600 hover:text-[#064E3B] rounded-lg hover:bg-slate-100 transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>

          {user ? (
            <Link
              to={getDashboardHome(user.role)}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-[#064E3B] hover:underline whitespace-nowrap shrink-0"
            >
              Portal
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex text-sm font-medium text-slate-700 hover:text-[#064E3B] whitespace-nowrap shrink-0"
            >
              Login
            </Link>
          )}

          <Link
            to="/apply"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32] transition-colors whitespace-nowrap shrink-0"
          >
            Apply Now
            <ArrowRight className="w-4 h-4" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
          <form onSubmit={handleSearch} className="max-w-2xl mx-auto flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search academic programmes, departments, or degrees..."
              className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0AA66A]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32]"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {item.label}
            </Link>
          ))}
          <Link
            to={user ? getDashboardHome(user.role) : '/login'}
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-semibold text-[#064E3B] bg-[#F5F8F6]"
          >
            {user ? 'Open Portal Dashboard' : 'Portal Login'}
          </Link>
        </div>
      )}
    </header>
  );
}

export function PublicFooter({ data }: { data: PublicBootstrapData | null }) {
  const settings = data?.universitySettings;
  const campuses = data?.campuses || [];

  return (
    <footer className="bg-[#071D2C] text-slate-300 pt-14 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-lg bg-[#0AA66A] text-white flex items-center justify-center">
                <Shield className="w-5 h-5" />
              </div>
              <span className="font-display font-bold text-lg text-white">
                {settings?.universityName || 'Antixor University'}
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Knowledge · Innovation · Global Impact. Connected across three synchronized campuses delivering world-class education.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Quick Links</h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/" className="hover:text-[#0AA66A] transition-colors">Home</Link></li>
              <li><Link to="/programmes" className="hover:text-[#0AA66A] transition-colors">Programmes</Link></li>
              <li><Link to="/admissions" className="hover:text-[#0AA66A] transition-colors">Admissions</Link></li>
              <li><Link to="/campuses" className="hover:text-[#0AA66A] transition-colors">Campus Network</Link></li>
              <li><Link to="/events" className="hover:text-[#0AA66A] transition-colors">Upcoming Events</Link></li>
              <li><Link to="/login" className="hover:text-[#0AA66A] transition-colors">University Portal Login</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Campuses</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              {campuses.map((c) => (
                <li key={c.id} className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#0AA66A] shrink-0 mt-0.5" />
                  <span>{c.shortName}: {c.city}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Contact Us</h3>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#0AA66A] shrink-0" />
                <span>{settings?.contactPhone || '+254 700 421 800'}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0AA66A] shrink-0" />
                <span>{settings?.contactEmail || 'admissions@antixor.edu'}</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#0AA66A] shrink-0 mt-0.5" />
                <span>{settings?.headquartersAddress || 'Campus A Heritage Way, Nairobi'}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} {settings?.universityName || 'Antixor University'}. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to="/contact" className="hover:text-white transition-colors">Support</Link>
            <Link to="/about" className="hover:text-white transition-colors">Governance</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
