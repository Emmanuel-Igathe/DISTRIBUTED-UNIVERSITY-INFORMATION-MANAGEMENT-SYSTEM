import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Globe,
  GraduationCap,
  HeartPulse,
  MapPin,
  Palette,
  Play,
  Star,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { PublicFooter, PublicNavbar, usePublicBootstrap } from '../../components/PublicLayout.tsx';

const LEVEL_TABS = ['All Programmes', 'Undergraduate', 'Postgraduate', 'Diploma & Certificate', 'Online Learning'] as const;

export default function HomePage() {
  const { data, reload } = usePublicBootstrap();
  const [selectedLevel, setSelectedLevel] = useState<string>('All Programmes');
  const [testimonialIndex, setTestimonialIndex] = useState(0);
  const [tourOpen, setTourOpen] = useState(false);
  const [rsvpSuccessId, setRsvpSuccessId] = useState<string | null>(null);

  const settings = data?.universitySettings;
  const programmes = data?.programmes || [];
  const filteredProgrammes =
    selectedLevel === 'All Programmes'
      ? programmes
      : programmes.filter((p) => p.level === selectedLevel);
  const testimonials = data?.testimonials || [];
  const news = data?.news || [];
  const events = data?.events || [];

  const handleRsvp = async (eventId: string) => {
    const resp = await fetch(`/api/public/events/${eventId}/rsvp`, { method: 'POST' });
    if (resp.ok) {
      setRsvpSuccessId(eventId);
      void reload();
    }
  };

  const facultyTiles = [
    { label: 'Computer Science & Technology', sub: 'Build the digital future', icon: Cpu, q: 'Computer' },
    { label: 'Business & Management', sub: 'Lead and innovate today', icon: Briefcase, q: 'Business' },
    { label: 'Engineering', sub: 'Design a better tomorrow', icon: Building2, q: 'Engineering' },
    { label: 'Arts & Humanities', sub: 'Explore, create, express', icon: Palette, q: 'Arts' },
    { label: 'Health & Life Sciences', sub: 'Advance human care', icon: HeartPulse, q: 'Health' },
  ];

  const visibleTestimonials = testimonials.length
    ? [0, 1, 2].map((offset) => testimonials[(testimonialIndex + offset) % testimonials.length])
    : [];

  return (
    <div className="min-h-screen bg-white text-[#071D2C]">
      <PublicNavbar universityName={settings?.universityName} />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#003F32] via-[#064E3B] to-[#071D2C] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold tracking-widest text-[#0AA66A] uppercase">
              {settings?.tagline || 'LEARN • GROW • BUILD YOUR FUTURE'}
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold leading-[1.1] tracking-tight [text-wrap:balance]">
              {settings?.heroTitle || 'Your Dream Education Starts'}{' '}
              <span className="text-[#0AA66A] italic font-bold">
                {settings?.heroHighlight || 'Here'}
              </span>
            </h1>
            <p className="text-base sm:text-lg text-slate-200 max-w-xl leading-relaxed">
              {settings?.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/programmes"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0AA66A] text-white text-sm font-semibold hover:bg-[#08945d] transition-colors whitespace-nowrap"
              >
                Explore Programmes
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/25 bg-white/10 text-white text-sm font-semibold hover:bg-white/15 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Watch Campus Tour
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-white/15 aspect-[16/10] bg-[#003F32]">
              <img
                src="/src/assets/images/hero_university_student_1796739252655.jpg"
                alt="Smiling university student walking on campus with textbooks"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071D2C]/70 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
                <div>
                  <p className="text-xs font-medium text-emerald-300">Three Connected Campuses</p>
                  <p className="text-sm font-semibold">Campus A · Campus B · Campus C</p>
                </div>
                <Link
                  to="/campuses"
                  className="text-xs font-semibold underline decoration-emerald-400 underline-offset-4 hover:text-emerald-200"
                >
                  View Network
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Statistics Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-7 relative z-10">
        <div className="bg-white rounded-xl border border-slate-200 shadow-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-6 flex items-center gap-4">
            <div className="w-11 h-11 rounded-lg bg-[#F5F8F6] text-[#064E3B] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-lg text-[#071D2C] tabular-nums">
                {settings?.stats.rankingLabel || 'Top Ranked'}
              </p>
              <p className="text-xs text-slate-500">{settings?.stats.rankingSublabel || 'University in the region'}</p>
            </div>
          </div>
          <div className="p-6 flex items-center gap-4">
            <div className="w-11 h-11 rounded-lg bg-[#F5F8F6] text-[#064E3B] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-lg text-[#071D2C] tabular-nums">
                {settings?.stats.programmesCount || '50+'}
              </p>
              <p className="text-xs text-slate-500">{settings?.stats.programmesSublabel || 'Academic Programmes'}</p>
            </div>
          </div>
          <div className="p-6 flex items-center gap-4">
            <div className="w-11 h-11 rounded-lg bg-[#F5F8F6] text-[#064E3B] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-lg text-[#071D2C] tabular-nums">
                {settings?.stats.studentsCount || '10,000+'}
              </p>
              <p className="text-xs text-slate-500">{settings?.stats.studentsSublabel || 'Active Students Worldwide'}</p>
            </div>
          </div>
          <div className="p-6 flex items-center gap-4">
            <div className="w-11 h-11 rounded-lg bg-[#F5F8F6] text-[#064E3B] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-lg text-[#071D2C] tabular-nums">
                {settings?.stats.employmentRate || '95%'}
              </p>
              <p className="text-xs text-slate-500">{settings?.stats.employmentSublabel || 'Graduate Employment Rate'}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Explore Our Academic Programmes Intro */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold tracking-wider text-[#0AA66A] uppercase">Our Programmes</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D2C] tracking-tight [text-wrap:balance]">
              Explore Our Academic Programmes
            </h2>
            <p className="text-slate-600 leading-relaxed max-w-lg">
              From distributed computing and systems engineering to global business and health sciences — discover accredited degrees synchronized across all three university campuses.
            </p>
            <Link
              to="/programmes"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32] transition-colors"
            >
              View All Programmes
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="lg:col-span-6">
            <div className="relative rounded-xl overflow-hidden border border-slate-200 aspect-[4/3] bg-[#F5F8F6]">
              <img
                src="/src/assets/images/programs_students_lab_1796739252954.jpg"
                alt="Students collaborating on laptops in library"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                className="absolute bottom-4 left-4 right-4 sm:right-auto bg-white/95 backdrop-blur px-4 py-3 rounded-lg shadow-md flex items-center gap-3 text-left hover:bg-white transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-[#064E3B] text-white flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 fill-current" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#071D2C]">Hands-on Learning</p>
                  <p className="text-xs text-slate-500">Real-world multi-campus labs</p>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* 5 Faculty Quick Strip */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {facultyTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.label}
                to={`/programmes?q=${encodeURIComponent(tile.q)}`}
                className="p-5 rounded-xl bg-[#F5F8F6] border border-slate-200/80 hover:border-[#0AA66A] hover:bg-white transition-colors group"
              >
                <div className="w-9 h-9 rounded-lg bg-white text-[#064E3B] border border-slate-200 flex items-center justify-center mb-3 group-hover:bg-[#064E3B] group-hover:text-white transition-colors">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-[#071D2C] leading-snug">{tile.label}</h3>
                <p className="text-xs text-slate-500 mt-1">{tile.sub}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Find the Right Path Dark Emerald Banner + Filterable Programmes Grid */}
      <section className="bg-[#F5F8F6] pb-16">
        <div className="bg-gradient-to-r from-[#003F32] via-[#064E3B] to-[#071D2C] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-semibold tracking-wider text-[#0AA66A] uppercase">Our Programmes</p>
              <h2 className="text-3xl font-bold tracking-tight [text-wrap:balance]">
                Find the Right Path for Your Future
              </h2>
              <p className="text-sm text-slate-200 max-w-xl leading-relaxed">
                Flexible learning options, expert academic guidance, and industry-relevant curricula replicated seamlessly across Campus A, Campus B, and Campus C.
              </p>
              <Link
                to="/programmes"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0AA66A] text-white text-sm font-semibold hover:bg-[#08945d] transition-colors"
              >
                Browse All Programmes
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden aspect-[16/9] border border-white/15">
                <img
                  src="/src/assets/images/campus_engineering_lab_1796739253317.jpg"
                  alt="Students working in engineering laboratory"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
          {/* Interactive Level Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-8 bg-white p-1.5 rounded-xl border border-slate-200 w-fit">
            {LEVEL_TABS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedLevel === lvl
                    ? 'bg-[#064E3B] text-white'
                    : 'text-slate-600 hover:text-[#064E3B] hover:bg-slate-50'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProgrammes.map((prog) => (
              <div
                key={prog.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col hover:border-[#0AA66A] transition-colors"
              >
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={prog.imageUrl || '/src/assets/images/programs_students_lab_1796739252954.jpg'}
                    alt={prog.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                    <span>{prog.level}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{prog.durationYears} Years</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{prog.code}</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#071D2C] mb-2">{prog.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed flex-1">{prog.description}</p>
                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">{prog.tuitionPerSemester} / sem</span>
                    <Link
                      to={`/programmes/${prog.id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#064E3B] hover:text-[#0AA66A]"
                    >
                      Explore
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Section: A Place to Learn, Grow and Belong */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-slate-200 items-stretch">
          <div className="lg:col-span-6 min-h-[320px] bg-slate-100">
            <img
              src="/src/assets/images/about_campus_courtyard_1796739253088.jpg"
              alt="University campus courtyard and buildings"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 bg-[#064E3B] text-white p-8 sm:p-12 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold tracking-wider text-[#0AA66A] uppercase">About Our University</p>
            <h2 className="text-3xl font-bold tracking-tight [text-wrap:balance]">
              {settings?.aboutTitle || 'A Place to Learn, Grow and Belong.'}
            </h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              {settings?.aboutDescription}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="space-y-1">
                <Building2 className="w-5 h-5 text-[#0AA66A]" />
                <p className="text-xs font-semibold">Modern Campus & Facilities</p>
              </div>
              <div className="space-y-1">
                <GraduationCap className="w-5 h-5 text-[#0AA66A]" />
                <p className="text-xs font-semibold">Expert Faculty & Mentors</p>
              </div>
              <div className="space-y-1">
                <Globe className="w-5 h-5 text-[#0AA66A]" />
                <p className="text-xs font-semibold">Global Opportunities</p>
              </div>
            </div>
            <div>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#064E3B] text-sm font-semibold hover:bg-slate-100 transition-colors"
              >
                Discover More
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Our Impact in Numbers */}
      <section className="bg-[#071D2C] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Our Impact in Numbers</h2>
            <p className="text-sm text-slate-400 mt-1">Years of excellence across three connected academic campuses.</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums">10+</p>
              <p className="text-xs text-slate-400 mt-1">Years of Excellence</p>
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums">{settings?.stats.programmesCount || '50+'}</p>
              <p className="text-xs text-slate-400 mt-1">Academic Programmes</p>
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums">{settings?.stats.studentsCount || '10,000+'}</p>
              <p className="text-xs text-slate-400 mt-1">Students Enrolled</p>
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-extrabold text-[#0AA66A] tabular-nums">{settings?.stats.employmentRate || '95%'}</p>
              <p className="text-xs text-slate-400 mt-1">Employment Rate</p>
            </div>
          </div>
        </div>
      </section>

      {/* Student Testimonials Carousel */}
      <section className="bg-[#F5F8F6] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#0AA66A] uppercase">Student Stories</p>
              <h2 className="text-3xl font-bold text-[#071D2C] tracking-tight mt-1">Real Stories. Lasting Impact.</h2>
            </div>
            {testimonials.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTestimonialIndex((i) => (i - 1 + testimonials.length) % testimonials.length)}
                  aria-label="Previous testimonial"
                  className="p-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTestimonialIndex((i) => (i + 1) % testimonials.length)}
                  aria-label="Next testimonial"
                  className="p-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {visibleTestimonials.map((item) => (
              <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
                <p className="text-sm text-slate-600 leading-relaxed italic">"{item.quote}"</p>
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#071D2C]">{item.studentName}</p>
                    <p className="text-xs text-slate-500">{item.programme} · {item.campusName}</p>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${item.rating} stars`}>
                    {Array.from({ length: item.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* News & Updates */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#0AA66A] uppercase">Latest News</p>
            <h2 className="text-3xl font-bold text-[#071D2C] tracking-tight mt-1">News & Updates</h2>
          </div>
          <Link to="/news" className="text-sm font-semibold text-[#064E3B] hover:text-[#0AA66A] inline-flex items-center gap-1">
            View All News
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {news.slice(0, 3).map((article) => (
            <article key={article.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
              <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                <img
                  src={article.imageUrl}
                  alt={article.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <p className="text-xs text-slate-500 mb-2">
                  {article.publishedDate} · {article.category}
                </p>
                <h3 className="text-base font-bold text-[#071D2C] mb-2 leading-snug">{article.title}</h3>
                <p className="text-sm text-slate-600 flex-1">{article.summary}</p>
                <Link
                  to={`/news/${article.id}`}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#064E3B] hover:text-[#0AA66A]"
                >
                  Read More
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="bg-[#F5F8F6] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#0AA66A] uppercase">Upcoming Events</p>
                <h2 className="text-3xl font-bold text-[#071D2C] tracking-tight mt-1">Don&apos;t Miss Out</h2>
              </div>
              <Link to="/events" className="text-sm font-semibold text-[#064E3B] hover:underline">
                View All Events
              </Link>
            </div>
            <div className="space-y-4">
              {events.slice(0, 3).map((evt) => (
                <div key={evt.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-lg bg-[#064E3B] text-white flex flex-col items-center justify-center shrink-0">
                      <span className="text-lg font-bold leading-none tabular-nums">{evt.dayNumber}</span>
                      <span className="text-[10px] font-semibold tracking-wider mt-1">{evt.monthLabel}</span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#071D2C]">{evt.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                        <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" />{evt.location}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" />{evt.timeRange}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRsvp(evt.id)}
                    className="px-3.5 py-2 rounded-lg border border-[#064E3B] text-[#064E3B] text-xs font-semibold hover:bg-[#064E3B] hover:text-white transition-colors shrink-0 whitespace-nowrap"
                  >
                    {rsvpSuccessId === evt.id ? `Registered (${evt.registrationsCount})` : 'Register'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-[4/3]">
              <img
                src="/src/assets/images/campus_seminar_event_1796739253377.jpg"
                alt="Interactive university seminar and career workshop"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action Banner */}
      <section className="relative overflow-hidden bg-[#003F32] text-white">
        <img
          src="/src/assets/images/cta_campus_lawn_1796739253873.jpg"
          alt="Students gathered on sunlit university lawn"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight [text-wrap:balance]">
              Ready to Start Your Journey at {settings?.universityName || 'Antixor University'}?
            </h2>
            <p className="text-slate-200 text-base">
              Apply across Campus A, Campus B, or Campus C and join a resilient multi-campus academic community.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Link
              to="/apply"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0AA66A] text-white text-sm font-semibold hover:bg-[#08945d] transition-colors whitespace-nowrap"
            >
              Apply Now
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/programmes"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white text-[#064E3B] text-sm font-semibold hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              Explore Programmes
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter data={data} />

      {/* Virtual Campus Tour Modal */}
      {tourOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg text-[#071D2C]">Multi-Campus Virtual Tour</h3>
                <p className="text-xs text-slate-500">Explore our three interconnected regional university campuses</p>
              </div>
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              {(data?.campuses || []).map((c, idx) => (
                <div key={c.id} className="rounded-xl border border-slate-200 overflow-hidden bg-[#F5F8F6]">
                  <img
                    src={
                      idx === 0
                        ? '/src/assets/images/about_campus_courtyard_1796739253088.jpg'
                        : idx === 1
                          ? '/src/assets/images/campus_engineering_lab_1796739253317.jpg'
                          : '/src/assets/images/cta_campus_lawn_1796739253873.jpg'
                    }
                    alt={c.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover"
                  />
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs font-mono text-[#064E3B] font-semibold">{c.code}</p>
                    <h4 className="font-bold text-sm text-[#071D2C]">{c.shortName}</h4>
                    <p className="text-xs text-slate-600">{c.city}</p>
                    <p className="text-xs text-slate-500">{c.address}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
              <Link
                to="/campuses"
                onClick={() => setTourOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#003F32]"
              >
                Inspect Campus Network
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
