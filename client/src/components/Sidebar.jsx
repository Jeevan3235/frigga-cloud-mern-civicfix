import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  CheckSquare,
  ClipboardList,
  FilePlus2,
  FolderKanban,
  History,
  LayoutDashboard,
  MapPin,
  User,
  Users,
  Wrench,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_MENUS = {
  CITIZEN: [
    { to: '/citizen/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/citizen/create', label: 'Report Problem', icon: FilePlus2 },
    { to: '/citizen/complaints', label: 'My Complaints', icon: ClipboardList },
    { to: '/citizen/track', label: 'Track Progress', icon: MapPin },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/profile', label: 'Profile', icon: User }
  ],
  ADMIN: [
    { to: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
    { to: '/admin/complaints', label: 'All Complaints', icon: FolderKanban },
    { to: '/admin/assignments', label: 'Assignments', icon: ClipboardList },
    { to: '/admin/verifications', label: 'Verifications', icon: CheckSquare },
    { to: '/admin/teams', label: 'Maintenance Teams', icon: Users },
    { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
    { to: '/admin/logs', label: 'Activity Logs', icon: Activity },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/profile', label: 'Profile', icon: User }
  ],
  MAINTENANCE: [
    { to: '/maintenance/dashboard', label: 'Team Dashboard', icon: LayoutDashboard },
    { to: '/maintenance/assignments', label: 'Assigned Work', icon: Wrench },
    { to: '/maintenance/history', label: 'Work History', icon: History },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/profile', label: 'Profile', icon: User }
  ]
};

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  if (!user) return null;

  const items = ROLE_MENUS[user.role] || [];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-blue-50 text-blue-700 border border-blue-200'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transform transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between px-4 h-16 border-b border-slate-200 lg:hidden">
          <span className="font-bold text-slate-900">Navigation</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-1">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {user.role} Portal
          </p>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={linkClass}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </aside>
    </>
  );
}
