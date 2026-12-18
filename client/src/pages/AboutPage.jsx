import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">About CivicFix</h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            CivicFix is a full-stack MERN community problem reporting and resolution management
            platform designed to make local issue tracking structured, accountable, and verifiable.
          </p>

          <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900">
            <strong>Prototype Notice:</strong> CivicFix is an independent software prototype built
            for community workflow demonstration. It does not claim integration with any official
            municipal or government department system.
          </div>

          <h2 className="text-lg font-semibold text-slate-900 pt-2">
            How Photographs & Location Information Are Used
          </h2>
          <ul className="list-disc pl-5 text-sm text-slate-600 space-y-2">
            <li>
              <strong>Photographs:</strong> Problem photos submitted by citizens and completion
              photos uploaded by maintenance teams are stored securely and preserved for audit
              comparison before a complaint is marked resolved.
            </li>
            <li>
              <strong>Location Data:</strong> GPS access is strictly optional and only requested when
              you click <em>Use My GPS Location</em>. You may always place a pin manually on
              OpenStreetMap or provide area, city, and state text fields.
            </li>
            <li>
              <strong>Privacy:</strong> Citizen email addresses and phone numbers are never exposed
              publicly or shared with maintenance field accounts.
            </li>
          </ul>
        </div>
      </main>
      <Footer />
    </div>
  );
}
