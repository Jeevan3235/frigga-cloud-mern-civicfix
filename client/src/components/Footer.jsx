import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <p>
          &copy; {new Date().getFullYear()} CivicFix — Independent Community Problem Reporting
          Prototype (No official municipal system integration claimed).
        </p>
        <div className="flex items-center gap-4">
          <Link to="/about" className="hover:text-slate-900">
            About & Privacy
          </Link>
          <Link to="/login" className="hover:text-slate-900">
            Portal Login
          </Link>
        </div>
      </div>
    </footer>
  );
}
