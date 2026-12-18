import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  ShieldAlert,
  Wrench
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { COMPLAINT_CATEGORIES } from '../utils/constants';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();

  const ctaPath =
    user?.role === 'ADMIN'
      ? '/admin/dashboard'
      : user?.role === 'MAINTENANCE'
      ? '/maintenance/dashboard'
      : user
      ? '/citizen/dashboard'
      : '/register';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                Smart Community Problem Reporting & Resolution
              </span>
              <h1 className="text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-tight">
                Report local civic issues. Track verified resolution.
              </h1>
              <p className="text-base sm:text-lg text-slate-600">
                CivicFix connects residents, jurisdiction administrators, and maintenance teams in
                one transparent workflow—from photographic submission to admin-verified completion.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={ctaPath}
                  className="px-5 py-3 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700"
                >
                  {user ? 'Open My Dashboard' : 'Report an Issue as Citizen'}
                </Link>
                <Link
                  to="/about"
                  className="px-5 py-3 rounded-lg border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
                >
                  How CivicFix Works
                </Link>
              </div>
              <p className="text-xs text-slate-500 pt-1">
                Independent prototype platform. Not affiliated with official government or municipal
                complaint systems.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Verified 7-Step Lifecycle
              </h2>
              <div className="space-y-3">
                {[
                  {
                    icon: Camera,
                    title: '1. Citizen Submission',
                    desc: 'Upload original photo, category, and optional GPS or map pin.'
                  },
                  {
                    icon: ShieldAlert,
                    title: '2. Administrator Review & Assignment',
                    desc: 'Verify details, set priority, and dispatch an authorized maintenance team.'
                  },
                  {
                    icon: Wrench,
                    title: '3. Maintenance Execution',
                    desc: 'Team accepts task, logs progress photos, and uploads completion proof.'
                  },
                  {
                    icon: CheckCircle2,
                    title: '4. Admin Verification & Closure',
                    desc: 'Complaint turns RESOLVED only after completion evidence passes review.'
                  }
                ].map((step) => {
                  const Icon = step.icon;
                  return (
                    <div
                      key={step.title}
                      className="flex items-start gap-3 p-3 bg-white rounded-xl border border-slate-200"
                    >
                      <div className="p-2 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Supported Categories */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Supported Issue Categories</h2>
              <p className="text-sm text-slate-600 mt-1">
                Built for towns, cities, and residential communities everywhere.
              </p>
            </div>
            <Link
              to="/login"
              className="text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              Sign in to Portal &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {COMPLAINT_CATEGORIES.map((category) => (
              <div
                key={category}
                className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3"
              >
                <div className="p-2 rounded-lg bg-slate-100 text-slate-700">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-slate-800">{category}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy & Accountability */}
        <section className="bg-white border-t border-slate-200 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <MapPin className="w-5 h-5 text-blue-600 mb-2" />
              <h3 className="font-semibold text-slate-900 text-sm">Optional GPS & Map Pin</h3>
              <p className="text-xs text-slate-600 mt-1">
                GPS permission is never forced. Select any spot manually on OpenStreetMap.
              </p>
            </div>
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <ShieldAlert className="w-5 h-5 text-blue-600 mb-2" />
              <h3 className="font-semibold text-slate-900 text-sm">Strict Role Enforcement</h3>
              <p className="text-xs text-slate-600 mt-1">
                Citizens, Admins, and Maintenance teams have server-enforced access boundaries.
              </p>
            </div>
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <CheckCircle2 className="w-5 h-5 text-blue-600 mb-2" />
              <h3 className="font-semibold text-slate-900 text-sm">Audit & Before/After Proof</h3>
              <p className="text-xs text-slate-600 mt-1">
                Every status change, assignment, and verification decision is logged permanently.
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
