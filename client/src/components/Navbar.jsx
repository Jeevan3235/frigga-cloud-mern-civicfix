import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, UserCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

export default function Navbar({ onToggleSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const homePath =
    user?.role === 'ADMIN'
      ? '/admin/dashboard'
      : user?.role === 'MAINTENANCE'
      ? '/maintenance/dashboard'
      : user
      ? '/citizen/dashboard'
      : '/';

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {user && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <Link to={homePath} className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-bold text-slate-900 tracking-tight">CivicFix</span>
              <span className="hidden sm:block text-[11px] text-slate-500 -mt-1">
                Community Issue Resolution
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex items-center gap-2 sm:gap-4">
          {!user ? (
            <>
              <Link
                to="/about"
                className="text-sm font-medium text-slate-600 hover:text-slate-900 px-2 py-1"
              >
                About
              </Link>
              <Link
                to="/login"
                className="text-sm font-medium text-slate-700 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-300"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 rounded-lg"
              >
                Register
              </Link>
            </>
          ) : (
            <>
              <NotificationBell />
              <Link
                to="/profile"
                className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-sm"
              >
                <UserCircle className="w-5 h-5 text-slate-500" />
                <div className="text-left leading-tight">
                  <p className="font-semibold text-slate-900 text-xs">{user.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {user.role} • {user.city}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
