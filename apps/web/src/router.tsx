import React from 'react';
import { Navigate, Route, Routes } from 'react-router';
import type { AccountRole } from '@library-lms/shared';
import { AppShellLayout } from './components/AppShellLayout';
import { useAuth } from './lib/auth-context';
import { AdminStaffAccountsPage } from './pages/AdminStaffAccountsPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { CatalogPage } from './pages/CatalogPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { CirculationDeskPage } from './pages/CirculationDeskPage';
import { LoginPage } from './pages/LoginPage';
import { MemberLoansPage } from './pages/MemberLoansPage';
import { MemberProfilePage } from './pages/MemberProfilePage';
import { MemberReservationsPage } from './pages/MemberReservationsPage';
import { ReportsDashboardPage } from './pages/ReportsDashboardPage';
import { StaffCatalogPage } from './pages/StaffCatalogPage';
import { StaffFinesPage } from './pages/StaffFinesPage';
import { StaffMembersPage } from './pages/StaffMembersPage';

function RequireAuth({
  children,
  roles,
}: {
  children: React.ReactElement;
  roles?: AccountRole[];
}) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }
  return children;
}

function homeForRole(role: AccountRole): string {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'staff') return '/staff/desk';
  return '/catalog';
}

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  return <Navigate to={homeForRole(user.role)} replace />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/change-password" element={<ChangePasswordPage />} />
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<AppShellLayout />}>
        <Route
          path="/catalog"
          element={
            <RequireAuth>
              <CatalogPage />
            </RequireAuth>
          }
        />
        <Route
          path="/books/:id"
          element={
            <RequireAuth>
              <BookDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/my-loans"
          element={
            <RequireAuth roles={['member']}>
              <MemberLoansPage />
            </RequireAuth>
          }
        />
        <Route
          path="/my-reservations"
          element={
            <RequireAuth roles={['member']}>
              <MemberReservationsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth roles={['member']}>
              <MemberProfilePage />
            </RequireAuth>
          }
        />

        <Route
          path="/staff/desk"
          element={
            <RequireAuth roles={['staff', 'admin']}>
              <CirculationDeskPage />
            </RequireAuth>
          }
        />
        <Route
          path="/staff/members"
          element={
            <RequireAuth roles={['staff', 'admin']}>
              <StaffMembersPage />
            </RequireAuth>
          }
        />
        <Route
          path="/staff/catalog"
          element={
            <RequireAuth roles={['staff', 'admin']}>
              <StaffCatalogPage />
            </RequireAuth>
          }
        />
        <Route
          path="/staff/fines"
          element={
            <RequireAuth roles={['staff', 'admin']}>
              <StaffFinesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/staff/reports"
          element={
            <RequireAuth roles={['staff', 'admin']}>
              <ReportsDashboardPage />
            </RequireAuth>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <RequireAuth roles={['admin']}>
              <ReportsDashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/reports"
          element={
            <RequireAuth roles={['admin']}>
              <ReportsDashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/staff-accounts"
          element={
            <RequireAuth roles={['admin']}>
              <AdminStaffAccountsPage />
            </RequireAuth>
          }
        />
      </Route>
    </Routes>
  );
}
