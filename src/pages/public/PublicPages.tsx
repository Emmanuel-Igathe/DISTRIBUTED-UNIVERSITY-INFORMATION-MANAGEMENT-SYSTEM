import React, { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, Calendar, CheckCircle2, Mail, MapPin, Phone, Server } from 'lucide-react';
import { PublicFooter, PublicNavbar, usePublicBootstrap } from '../../components/PublicLayout.tsx';

export function ProgrammesPage() {
  const { data } = usePublicBootstrap();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [level, setLevel] = useState('All');

  const programmes = (data?.programmes || []).filter((p) => {
    const matchesQ =
      !query.trim() ||
      p.title.toLowerCase().includes(query.toLowerCase()) ||
      p.description.toLowerCase().includes(query.toLowerCase()) ||
      p.code.toLowerCase().includes(query.toLowerCase());
    const matchesLevel = level === 'All' || p.level === level;
    return matchesQ && matchesLevel;
  });

  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="bg-[#064E3B] text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight">Academic Programmes</h1>
          <p className="text-slate-200 mt-2 max-w-2xl">
            Accredited undergraduate, postgraduate, and online qualifications replicated across our campus network.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center bg-white p-4 rounded-xl border border-slate-200">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by programme name, code, or field..."
            className="flex-1 px-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0AA66A]"
          />
          <div className="flex flex-wrap gap-2">
            {['All', 'Undergraduate', 'Postgraduate', 'Diploma & Certificate', 'Online Learning'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevel(lvl)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                  level === lvl ? 'bg-[#064E3B] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {programmes.map((prog) => (
            <div key={prog.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
              <img
                src={prog.imageUrl || '/src/assets/images/programs_students_lab_1796739252954.jpg'}
                alt={prog.title}
                referrerPolicy="no-referrer"
                className="w-full h-44 object-cover"
              />
              <div className="p-6 flex-1 flex flex-col">
                <p className="text-xs text-slate-500 mb-1">{prog.level} · {prog.code}</p>
                <h2 className="text-lg font-bold text-[#071D2C] mb-2">{prog.title}</h2>
                <p className="text-sm text-slate-600 flex-1">{prog.description}</p>
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{prog.durationYears} Years</span>
                  <Link to={`/programmes/${prog.id}`} className="text-sm font-semibold text-[#064E3B] inline-flex items-center gap-1">
                    Programme Details <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <PublicFooter data={data} />
    </div>
  );
}

export function ProgrammeDetailPage() {
  const { id } = useParams();
  const { data } = usePublicBootstrap();
  const prog = data?.programmes.find((p) => p.id === id);

  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link to="/programmes" className="inline-flex items-center gap-2 text-sm font-semibold text-[#064E3B] mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to Programmes
        </Link>
        {prog ? (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <img
              src={prog.imageUrl || '/src/assets/images/programs_students_lab_1796739252954.jpg'}
              alt={prog.title}
              referrerPolicy="no-referrer"
              className="w-full h-64 object-cover"
            />
            <div className="p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#0AA66A] font-semibold">{prog.code} · {prog.level}</p>
                  <h1 className="text-3xl font-bold text-[#071D2C] mt-1">{prog.title}</h1>
                </div>
                <Link
                  to={`/apply?programme=${prog.id}`}
                  className="px-6 py-3 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32]"
                >
                  Apply for This Programme
                </Link>
              </div>
              <p className="text-slate-600 leading-relaxed">{prog.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
                <div className="p-4 rounded-xl bg-[#F5F8F6]">
                  <p className="text-xs text-slate-500">Duration</p>
                  <p className="font-bold text-lg text-[#071D2C]">{prog.durationYears} Academic Years</p>
                </div>
                <div className="p-4 rounded-xl bg-[#F5F8F6]">
                  <p className="text-xs text-slate-500">Tuition</p>
                  <p className="font-bold text-lg text-[#071D2C]">{prog.tuitionPerSemester} / Semester</p>
                </div>
                <div className="p-4 rounded-xl bg-[#F5F8F6]">
                  <p className="text-xs text-slate-500">Offered At</p>
                  <p className="font-bold text-sm text-[#071D2C] mt-1">{prog.campusIds.join(', ').toUpperCase()}</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl p-10 text-center border border-slate-200">Programme not found.</div>
        )}
      </div>
      <PublicFooter data={data} />
    </div>
  );
}

export function AdmissionsApplyPage() {
  const { data } = usePublicBootstrap();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    applicantName: '',
    email: '',
    phone: '',
    programmeId: searchParams.get('programme') || 'prog-cs',
    preferredCampusId: 'campus-a',
    highSchoolOrPriorDegree: '',
    statement: '',
  });
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const resp = await fetch('/api/public/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const payload = await resp.json();
    if (!resp.ok) {
      setError(payload.error || 'Submission failed.');
      return;
    }
    setSubmittedId(payload.application.id);
  };

  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="bg-[#064E3B] text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight">Admissions & Online Application</h1>
          <p className="text-slate-200 mt-2">Apply to study at Campus A, Campus B, or Campus C.</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {submittedId ? (
          <div className="bg-white rounded-2xl border border-emerald-200 p-10 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#0AA66A] mx-auto" />
            <h2 className="text-2xl font-bold text-[#071D2C]">Application Submitted</h2>
            <p className="text-slate-600">
              Your application reference is <span className="font-mono font-semibold text-[#064E3B]">{submittedId}</span>. Admissions officers at your chosen campus have been notified.
            </p>
            <button
              type="button"
              onClick={() => setSubmittedId(null)}
              className="px-5 py-2.5 rounded-lg bg-[#064E3B] text-white text-sm font-semibold"
            >
              Submit Another Application
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-8 space-y-5">
            <h2 className="text-xl font-bold text-[#071D2C]">Applicant Details</h2>
            {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                <input
                  required
                  value={form.applicantName}
                  onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Campus</label>
                <select
                  value={form.preferredCampusId}
                  onChange={(e) => setForm({ ...form, preferredCampusId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {(data?.campuses || []).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Academic Programme</label>
                <select
                  value={form.programmeId}
                  onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {(data?.programmes || []).map((p) => (
                    <option key={p.id} value={p.id}>{p.title} ({p.level})</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Prior Qualification / School</label>
                <input
                  value={form.highSchoolOrPriorDegree}
                  onChange={(e) => setForm({ ...form, highSchoolOrPriorDegree: e.target.value })}
                  placeholder="e.g. Kenya Certificate of Secondary Education / BSc"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Personal Statement</label>
                <textarea
                  rows={4}
                  value={form.statement}
                  onChange={(e) => setForm({ ...form, statement: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32]"
            >
              Submit Application
            </button>
          </form>
        )}
      </div>
      <PublicFooter data={data} />
    </div>
  );
}

export function CampusesPage() {
  const { data } = usePublicBootstrap();
  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="bg-[#064E3B] text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight">Connected Campus Network</h1>
          <p className="text-slate-200 mt-2">Three regional campuses synchronized in real time via our multi-tier distributed architecture.</p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
        {(data?.campuses || []).map((c) => {
          const srv = data?.campusServers.find((s) => s.campusId === c.id);
          return (
            <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-[#064E3B]">{c.code}</span>
                <span className={`text-xs font-semibold ${srv?.serverStatus === 'ONLINE' ? 'text-emerald-700' : 'text-red-600'}`}>
                  {srv?.serverStatus || 'ONLINE'} · {srv?.databaseStatus || 'SYNCHRONIZED'}
                </span>
              </div>
              <h2 className="text-lg font-bold text-[#071D2C]">{c.name}</h2>
              <div className="space-y-2 text-sm text-slate-600">
                <p className="flex items-start gap-2"><MapPin className="w-4 h-4 text-[#0AA66A] shrink-0 mt-0.5" />{c.address}</p>
                <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-[#0AA66A]" />{c.phone}</p>
                <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#0AA66A]" />{c.email}</p>
                <p className="flex items-center gap-2"><Server className="w-4 h-4 text-[#0AA66A]" />{c.isPrimaryAuthority ? 'Central Authoritative Node + Replica' : 'Regional Application Node + Replica'}</p>
              </div>
            </div>
          );
        })}
      </div>
      <PublicFooter data={data} />
    </div>
  );
}

export function AboutPage() {
  const { data } = usePublicBootstrap();
  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="bg-[#064E3B] text-white py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl sm:text-4xl font-bold">{data?.universitySettings.aboutTitle || 'A Place to Learn, Grow and Belong.'}</h1>
          <p className="text-slate-200 mt-4 leading-relaxed">{data?.universitySettings.aboutDescription}</p>
        </div>
      </div>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <img
          src="/src/assets/images/about_campus_courtyard_1796739253088.jpg"
          alt="Campus courtyard"
          referrerPolicy="no-referrer"
          className="rounded-xl border border-slate-200 w-full object-cover aspect-[4/3]"
        />
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-[#071D2C]">Multi-Tier Distributed Academic Architecture</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Built around three geographically separated campuses (Campus A, Campus B, and Campus C), our information system guarantees consistent student records, controlled examination result updates, optimistic concurrency control, and automated failure recovery.
          </p>
          <div className="p-4 rounded-xl bg-[#F5F8F6] border border-slate-200 text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-[#064E3B] flex items-center gap-1.5"><Building2 className="w-4 h-4" /> Presentation · Application · Data Layers</p>
            <p>Each campus maintains logical replicas synchronized through idempotent outbox queues.</p>
          </div>
        </div>
      </div>
      <PublicFooter data={data} />
    </div>
  );
}

export function NewsListPage() {
  const { data } = usePublicBootstrap();
  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="bg-[#064E3B] text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold">University News & Announcements</h1>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
        {(data?.news || []).map((article) => (
          <div key={article.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
            <img src={article.imageUrl} alt={article.title} referrerPolicy="no-referrer" className="w-full h-44 object-cover" />
            <div className="p-6 flex-1 flex flex-col">
              <p className="text-xs text-slate-500 mb-2">{article.publishedDate} · {article.category}</p>
              <h2 className="text-lg font-bold text-[#071D2C] mb-2">{article.title}</h2>
              <p className="text-sm text-slate-600 flex-1">{article.summary}</p>
              <Link to={`/news/${article.id}`} className="mt-4 text-sm font-semibold text-[#064E3B] inline-flex items-center gap-1">
                Read Full Story <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ))}
      </div>
      <PublicFooter data={data} />
    </div>
  );
}

export function NewsDetailPage() {
  const { id } = useParams();
  const { data } = usePublicBootstrap();
  const article = data?.news.find((n) => n.id === id);

  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link to="/news" className="inline-flex items-center gap-2 text-sm font-semibold text-[#064E3B] mb-6">
          <ArrowLeft className="w-4 h-4" /> All News
        </Link>
        {article ? (
          <article className="space-y-6">
            <p className="text-xs text-slate-500">{article.publishedDate} · {article.category}</p>
            <h1 className="text-3xl font-bold text-[#071D2C]">{article.title}</h1>
            <img src={article.imageUrl} alt={article.title} referrerPolicy="no-referrer" className="w-full rounded-xl aspect-[16/9] object-cover" />
            <p className="text-base text-slate-700 leading-relaxed whitespace-pre-line">{article.content}</p>
          </article>
        ) : (
          <p className="text-slate-500">Article not found.</p>
        )}
      </div>
      <PublicFooter data={data} />
    </div>
  );
}

export function EventsPage() {
  const { data, reload } = usePublicBootstrap();
  const [registered, setRegistered] = useState<string | null>(null);

  const register = async (id: string) => {
    const resp = await fetch(`/api/public/events/${id}/rsvp`, { method: 'POST' });
    if (resp.ok) {
      setRegistered(id);
      void reload();
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="bg-[#064E3B] text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold">Upcoming Campus Events</h1>
        </div>
      </div>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4">
        {(data?.events || []).map((evt) => (
          <div key={evt.id} className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-lg bg-[#064E3B] text-white flex flex-col items-center justify-center shrink-0">
                <span className="text-xl font-bold tabular-nums">{evt.dayNumber}</span>
                <span className="text-xs">{evt.monthLabel}</span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#071D2C]">{evt.title}</h2>
                <p className="text-sm text-slate-600 mt-1">{evt.description}</p>
                <p className="text-xs text-slate-500 mt-2 flex items-center gap-3">
                  <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{evt.location}</span>
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{evt.timeRange}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => register(evt.id)}
              className="px-4 py-2.5 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32] shrink-0"
            >
              {registered === evt.id ? `Registered (${evt.registrationsCount})` : `RSVP (${evt.registrationsCount})`}
            </button>
          </div>
        ))}
      </div>
      <PublicFooter data={data} />
    </div>
  );
}

export function ContactPage() {
  const { data } = usePublicBootstrap();
  const [sent, setSent] = useState(false);

  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <PublicNavbar universityName={data?.universitySettings.universityName} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h1 className="text-3xl font-bold text-[#071D2C]">Contact Admissions & Support</h1>
          <p className="text-sm text-slate-600">Reach any of our three campus offices for admissions, academic verification, or technical support.</p>
          <div className="space-y-3 text-sm text-slate-700 pt-2">
            <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-[#064E3B]" /> {data?.universitySettings.contactPhone}</p>
            <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#064E3B]" /> {data?.universitySettings.contactEmail}</p>
            <p className="flex items-start gap-2"><MapPin className="w-4 h-4 text-[#064E3B] mt-0.5" /> {data?.universitySettings.headquartersAddress}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          {sent ? (
            <div className="text-center py-8 space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#0AA66A] mx-auto" />
              <p className="font-bold text-[#071D2C]">Message Received</p>
              <p className="text-xs text-slate-500">Our campus helpdesk will reply via email.</p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="space-y-4"
            >
              <input required placeholder="Your Name" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required type="email" placeholder="Email Address" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
              <textarea required rows={4} placeholder="How can we help?" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
              <button type="submit" className="w-full py-2.5 rounded-lg bg-[#064E3B] text-white text-sm font-semibold">
                Send Inquiry
              </button>
            </form>
          )}
        </div>
      </div>
      <PublicFooter data={data} />
    </div>
  );
}
