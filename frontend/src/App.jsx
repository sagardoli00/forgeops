import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { PublicOnlyRoute } from "./auth/PublicOnlyRoute";
import { ErrorBoundary } from "./components/layout/ErrorBoundary";
import { ToastProvider } from "./components/layout/ToastContext";
import { AppShell } from "./components/layout/AppShell";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { VerifyEmailPage } from "./features/auth/VerifyEmailPage";
import { ForgotPasswordPage } from "./features/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "./features/auth/ResetPasswordPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { ProjectsPage } from "./features/projects/ProjectsPage";
import { ProjectDetailPage } from "./features/projects/ProjectDetailPage";
import { OrganizationsPage } from "./features/organizations/OrganizationsPage";
import { OrganizationDetailPage } from "./features/organizations/OrganizationDetailPage";
import { AcceptInvitationPage } from "./features/organizations/AcceptInvitationPage";
import { AccountSettingsPage } from "./features/account/AccountSettingsPage";
import { NotFoundPage } from "./features/errors/NotFoundPage";

export function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<PublicOnlyRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route
                  path="/forgot-password"
                  element={<ForgotPasswordPage />}
                />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
              </Route>

              <Route path="/verify-email" element={<VerifyEmailPage />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/projects/:id" element={<ProjectDetailPage />} />
                  <Route
                    path="/organizations"
                    element={<OrganizationsPage />}
                  />
                  <Route
                    path="/organizations/:organizationId"
                    element={<OrganizationDetailPage />}
                  />
                  <Route
                    path="/accept-invitation"
                    element={<AcceptInvitationPage />}
                  />
                  <Route
                    path="/settings/account"
                    element={<AccountSettingsPage />}
                  />
                </Route>
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
