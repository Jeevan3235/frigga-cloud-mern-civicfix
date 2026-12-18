import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

// Public & Auth Pages
import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';

// Citizen Pages
import CitizenDashboard from './pages/citizen/CitizenDashboard';
import CreateComplaintPage from './pages/citizen/CreateComplaintPage';
import MyComplaintsPage from './pages/citizen/MyComplaintsPage';
import CitizenComplaintDetailPage from './pages/citizen/CitizenComplaintDetailPage';
import ComplaintTrackingPage from './pages/citizen/ComplaintTrackingPage';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminComplaintsPage from './pages/admin/AdminComplaintsPage';
import AdminComplaintDetailPage from './pages/admin/AdminComplaintDetailPage';
import TeamManagementPage from './pages/admin/TeamManagementPage';
import AssignmentManagementPage from './pages/admin/AssignmentManagementPage';
import VerificationQueuePage from './pages/admin/VerificationQueuePage';
import ReportsAnalyticsPage from './pages/admin/ReportsAnalyticsPage';
import ActivityLogsPage from './pages/admin/ActivityLogsPage';

// Maintenance Pages
import MaintenanceDashboard from './pages/maintenance/MaintenanceDashboard';
import AssignedComplaintsPage from './pages/maintenance/AssignedComplaintsPage';
import MaintenanceComplaintDetailPage from './pages/maintenance/MaintenanceComplaintDetailPage';
import WorkHistoryPage from './pages/maintenance/WorkHistoryPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Shared Authenticated */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['CITIZEN', 'ADMIN', 'MAINTENANCE']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            {/* Citizen Routes */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['CITIZEN']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/citizen/dashboard" element={<CitizenDashboard />} />
              <Route path="/citizen/create" element={<CreateComplaintPage />} />
              <Route path="/citizen/complaints" element={<MyComplaintsPage />} />
              <Route path="/citizen/complaints/:id" element={<CitizenComplaintDetailPage />} />
              <Route path="/citizen/track" element={<ComplaintTrackingPage />} />
            </Route>

            {/* Admin Routes */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/complaints" element={<AdminComplaintsPage />} />
              <Route path="/admin/complaints/:id" element={<AdminComplaintDetailPage />} />
              <Route path="/admin/teams" element={<TeamManagementPage />} />
              <Route path="/admin/assignments" element={<AssignmentManagementPage />} />
              <Route path="/admin/verifications" element={<VerificationQueuePage />} />
              <Route path="/admin/reports" element={<ReportsAnalyticsPage />} />
              <Route path="/admin/logs" element={<ActivityLogsPage />} />
            </Route>

            {/* Maintenance Routes */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['MAINTENANCE']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/maintenance/dashboard" element={<MaintenanceDashboard />} />
              <Route path="/maintenance/assignments" element={<AssignedComplaintsPage />} />
              <Route
                path="/maintenance/complaints/:id"
                element={<MaintenanceComplaintDetailPage />}
              />
              <Route path="/maintenance/history" element={<WorkHistoryPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
