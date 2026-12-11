import { useEffect } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router';
import type { AccountRole } from '@library-lms/shared';
import { AppShellLayout } from './components/AppShellLayout';
import { useAuth } from './lib/auth-context';
import { useLibraryName } from './lib/library';
import { homeForRole } from './lib/roles';
import { AdminStaffAccountsPage } from './pages/AdminStaffAccountsPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { CatalogPage } from './pages/CatalogPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { CirculationDeskPage } from './pages/CirculationDeskPage';
import { LoginPage } from './pages/LoginPage';
import { MemberLoansPage } from './pages/MemberLoansPage';
import { MemberReservationsPage } from './pages/MemberReservationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReportsDashboardPage } from './pages/ReportsDashboardPage';
import { StaffCatalogPage } from './pages/StaffCatalogPage';
import { StaffFinesPage } from './pages/StaffFinesPage';
import { StaffMembersPage } from './pages/StaffMembersPage';

function RequireAuth({ roles }: { roles?: AccountRole[] }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }
  return <Outlet />;
}

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  return <Navigate to={user ? homeForRole(user.role) : '/login'} replace />;
}

export function AppRouter() {
  const libraryName = useLibraryName();
  useEffect(() => {
    if (libraryName) document.title = libraryName;
  }, [libraryName]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/change-password" element={<ChangePasswordPage />} />
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<AppShellLayout />}>
        <Route element={<RequireAuth />}>
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/books/:id" element={<BookDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        <Route element={<RequireAuth roles={['member']} />}>
          <Route path="/my-loans" element={<MemberLoansPage />} />
          <Route path="/my-reservations" element={<MemberReservationsPage />} />
        </Route>

        <Route element={<RequireAuth roles={['staff', 'admin']} />}>
          <Route path="/staff/desk" element={<CirculationDeskPage />} />
          <Route path="/staff/members" element={<StaffMembersPage />} />
          <Route path="/staff/catalog" element={<StaffCatalogPage />} />
          <Route path="/staff/fines" element={<StaffFinesPage />} />
          <Route path="/staff/reports" element={<ReportsDashboardPage />} />
        </Route>

        <Route element={<RequireAuth roles={['admin']} />}>
          <Route path="/admin/dashboard" element={<ReportsDashboardPage />} />
          <Route path="/admin/staff-accounts" element={<AdminStaffAccountsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
