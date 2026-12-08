import { useEffect, Component, lazy, Suspense, type ComponentType, type ReactNode, type ErrorInfo } from "react";

function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const key = "infrascan_chunk_reloaded";
    try {
      const mod = await factory();
      try { sessionStorage.removeItem(key); } catch { /* ignore */ }
      return mod;
    } catch (err) {
      let alreadyReloaded = false;
      try {
        alreadyReloaded = sessionStorage.getItem(key) === "1";
        if (!alreadyReloaded) sessionStorage.setItem(key, "1");
      } catch { /* ignore */ }
      if (!alreadyReloaded && typeof window !== "undefined") {
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { AppStoreProvider, useAppStore } from "@/store/app";
import { AuthProvider, useAuth } from "@/store/auth-context";
import { SessionTimeoutModal } from "@/components/auth/session-timeout-modal";
import { Toaster } from "@/components/ui/sonner";

import DashboardLayout from "@/components/watermelon/astrix-dashboard/dashboard-layout";
import { DashboardNavigationProvider } from "@/components/watermelon/astrix-dashboard/components/astrix/navigation";
import { ThemeProvider } from "@/components/watermelon/astrix-dashboard/components/astrix/theme-provider";

// Role-based Dashboards (lazy-loaded for fast initial landing page load)
const InspectorDashboard = lazyWithRetry(() => import("@/components/dashboard/role-dashboards/inspector-dashboard").then((m) => ({ default: m.InspectorDashboard })));
const CivilEngineerDashboard = lazyWithRetry(() => import("@/components/dashboard/role-dashboards/engineer-dashboard").then((m) => ({ default: m.CivilEngineerDashboard })));
const InfrastructureManagerDashboard = lazyWithRetry(() => import("@/components/dashboard/role-dashboards/manager-dashboard").then((m) => ({ default: m.InfrastructureManagerDashboard })));
const MaintenanceEngineerDashboard = lazyWithRetry(() => import("@/components/dashboard/role-dashboards/maintenance-dashboard").then((m) => ({ default: m.MaintenanceEngineerDashboard })));
const AdministratorDashboard = lazyWithRetry(() => import("@/components/dashboard/role-dashboards/admin-dashboard").then((m) => ({ default: m.AdministratorDashboard })));
const NotificationsCenter = lazyWithRetry(() => import("@/components/dashboard/notifications-center").then((m) => ({ default: m.NotificationsCenter })));

// Authentication Suite (Landing & Login kept eager; secondary pages lazy-loaded)
import LandingPage from "@/pages/landing";
import LoginPage from "@/pages/auth/login";
const RegisterPage = lazyWithRetry(() => import("@/pages/auth/register"));
const ForgotPasswordPage = lazyWithRetry(() => import("@/pages/auth/forgot-password"));
const ResetPasswordPage = lazyWithRetry(() => import("@/pages/auth/reset-password"));
const VerifyEmailPage = lazyWithRetry(() => import("@/pages/auth/verify-email"));
const TwoFactorPage = lazyWithRetry(() => import("@/pages/auth/mfa"));
const AcceptInvitationPage = lazyWithRetry(() => import("@/pages/auth/accept-invitation"));
const AccessDeniedPage = lazyWithRetry(() => import("@/pages/auth/access-denied"));
const AccountLockedPage = lazyWithRetry(() => import("@/pages/auth/account-locked"));
const SignedOutPage = lazyWithRetry(() => import("@/pages/auth/signed-out"));
const SetupPage = lazyWithRetry(() => import("@/pages/auth/setup"));
const OAuthCallbackPage = lazyWithRetry(() => import("@/pages/auth/oauth-callback"));

// Real Legal & Support Pages
const PrivacyPage = lazyWithRetry(() => import("@/pages/legal/privacy"));
const TermsPage = lazyWithRetry(() => import("@/pages/legal/terms"));
const AccessibilityPage = lazyWithRetry(() => import("@/pages/legal/accessibility"));
const ContactPage = lazyWithRetry(() => import("@/pages/legal/contact"));
const NotFoundPage = lazyWithRetry(() => import("@/pages/not-found"));

// Review Queue & Profile
const ReviewQueuePage = lazyWithRetry(() => import("@/pages/review-queue"));
const ProfilePage = lazyWithRetry(() => import("@/pages/profile"));
const ReportsPage = lazyWithRetry(() => import("@/pages/reports"));
import { normalizeRole, type RoleType } from "@/lib/rules";

// Core Infrastructure Views
const AssetsPage = lazyWithRetry(() => import("@/components/dashboard/assets").then((m) => ({ default: m.AssetsPage })));
const AssetDetailPage = lazyWithRetry(() => import("@/components/dashboard/asset-detail").then((m) => ({ default: m.AssetDetailPage })));
const InspectionsPage = lazyWithRetry(() => import("@/components/dashboard/inspections").then((m) => ({ default: m.InspectionsPage })));
const InspectionDetailPage = lazyWithRetry(() => import("@/components/dashboard/inspection-detail").then((m) => ({ default: m.InspectionDetailPage })));
const DamageMapPage = lazyWithRetry(() => import("@/pages/damage-map").then((m) => ({ default: m.DamageMapPage })));
const DamageAnalyticsPage = lazyWithRetry(() => import("@/pages/damage-analytics").then((m) => ({ default: m.DamageAnalyticsPage })));
const InspectionNewPage = lazyWithRetry(() => import("@/components/dashboard/inspection-new").then((m) => ({ default: m.InspectionNewPage })));
const AnalysisDetailPage = lazyWithRetry(() => import("@/components/dashboard/analysis-detail").then((m) => ({ default: m.AnalysisDetailPage })));
const MaintenancePage = lazyWithRetry(() => import("@/components/dashboard/maintenance").then((m) => ({ default: m.MaintenancePage })));

/* ------------------------------------------------------------------ */
/* Route Guards & Session Bridges                                     */
/* ------------------------------------------------------------------ */

function RequireSession({ children }: { children: ReactNode }) {
  const { state, signIn, signOut } = useAppStore();
  const { user, isLoading } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (user && !state.session) {
      const match = state.users.find(
        (u) =>
          u.role ===
          (user.role === "maintenance"
            ? "maintenance-engineer"
            : user.role === "engineer"
            ? "civil-engineer"
            : user.role)
      );
      if (match) {
        signIn(match.id);
      }
    } else if (!user && state.session) {
      signOut();
    }
  }, [user, state.session, state.users, signIn, signOut]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-xs text-muted-foreground font-mono">Restoring session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

function RequireRole({ allowedRoles, children }: { allowedRoles: RoleType[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const role = normalizeRole(user.role);
  if (!allowedRoles.includes(role)) {
    return <Navigate to="/access-denied" replace />;
  }
  return <>{children}</>;
}

function DashboardRoleDispatcher() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  const role = normalizeRole(user.role);

  if (role === "inspector") return <InspectorDashboard />;
  if (role === "manager") return <InfrastructureManagerDashboard />;
  if (role === "maintenance") return <MaintenanceEngineerDashboard />;
  if (role === "admin") return <AdministratorDashboard />;
  return <CivilEngineerDashboard />;
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class DashboardErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Dashboard error boundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 max-w-2xl mx-auto my-12 rounded-2xl border border-destructive/30 bg-destructive/5 space-y-4 text-center">
          <div className="size-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto text-xl font-bold">
            !
          </div>
          <h2 className="text-lg font-bold text-foreground">Dashboard View Encountered an Issue</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {this.state.error?.message || "An unexpected error occurred while rendering this dashboard widget."}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Reload Page
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.href = "/app/dashboard";
              }}
              className="px-4 py-2 rounded-lg border border-border bg-card text-foreground text-xs font-semibold hover:bg-muted transition-colors"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DashboardShell() {
  return (
    <DashboardNavigationProvider>
      <DashboardLayout>
        <DashboardErrorBoundary>
          <Outlet />
        </DashboardErrorBoundary>
      </DashboardLayout>
    </DashboardNavigationProvider>
  );
}

function AssetDetailRoute() {
  const { id = "" } = useParams();
  return <AssetDetailPage assetId={id} />;
}

/* ------------------------------------------------------------------ */
/* Main Application Routes Table                                      */
/* ------------------------------------------------------------------ */

export default function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="infrascan-theme-v2">
      <AuthProvider>
        <AppStoreProvider>
          <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-background"><div className="size-8 rounded-full border-2 border-primary border-t-transparent animate-spin" /></div>}>
          <Routes>
            {/* Landing / Marketing Page (Part 1) */}
            <Route path="/" element={<LandingPage />} />

          {/* Authentication & Account Flow (Part 2) */}
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signin" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/two-factor" element={<TwoFactorPage />} />
          <Route path="/mfa" element={<TwoFactorPage />} />
          <Route path="/oauth/callback" element={<OAuthCallbackPage />} />
          <Route path="/accept-invite" element={<AcceptInvitationPage />} />
          <Route path="/invitations/:token" element={<AcceptInvitationPage />} />
          <Route path="/signed-out" element={<SignedOutPage />} />
          <Route path="/access-denied" element={<AccessDeniedPage />} />
          <Route path="/403" element={<AccessDeniedPage />} />
          <Route path="/account-locked" element={<AccountLockedPage />} />

          {/* Legal and Support Pages (Part 0.2 Rule 8) */}
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/accessibility" element={<AccessibilityPage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Protected Application Routes under /app/* (Part 3) */}
          <Route
            path="/app"
            element={
              <RequireSession>
                <DashboardShell />
              </RequireSession>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardRoleDispatcher />} />
            <Route path="review" element={<RequireRole allowedRoles={["engineer", "manager", "admin"]}><ReviewQueuePage /></RequireRole>} />
            <Route path="review/:id" element={<RequireRole allowedRoles={["engineer", "manager", "admin"]}><AnalysisDetailPage /></RequireRole>} />
            <Route path="analysis/:id" element={<RequireRole allowedRoles={["engineer", "manager", "admin"]}><AnalysisDetailPage /></RequireRole>} />
            <Route path="maintenance" element={<RequireRole allowedRoles={["maintenance", "manager", "admin"]}><MaintenancePage /></RequireRole>} />
            <Route path="maintenance/:id" element={<RequireRole allowedRoles={["maintenance", "manager", "admin"]}><MaintenancePage /></RequireRole>} />
            <Route path="assets" element={<AssetsPage />} />
            <Route path="assets/:id" element={<AssetDetailRoute />} />
            <Route path="inspections" element={<RequireRole allowedRoles={["inspector", "engineer", "manager", "admin"]}><InspectionsPage /></RequireRole>} />
            <Route path="inspections/new" element={<RequireRole allowedRoles={["inspector", "manager", "admin"]}><InspectionNewPage /></RequireRole>} />
            <Route path="inspections/:id" element={<RequireRole allowedRoles={["inspector", "engineer", "manager", "admin"]}><InspectionDetailPage /></RequireRole>} />
            <Route path="reports" element={<RequireRole allowedRoles={["engineer", "manager", "admin"]}><ReportsPage /></RequireRole>} />
            <Route path="notifications" element={<NotificationsCenter />} />
            <Route path="map" element={<DamageMapPage />} />
            <Route path="analytics" element={<DamageAnalyticsPage />} />
            <Route path="profile" element={<ProfilePage />} />

            {/* Direct role shortcuts */}
            <Route path="inspector" element={<RequireRole allowedRoles={["inspector", "admin"]}><InspectorDashboard /></RequireRole>} />
            <Route path="engineer" element={<RequireRole allowedRoles={["engineer", "admin"]}><CivilEngineerDashboard /></RequireRole>} />
            <Route path="manager" element={<RequireRole allowedRoles={["manager", "admin"]}><InfrastructureManagerDashboard /></RequireRole>} />
            <Route path="maintenance-console" element={<RequireRole allowedRoles={["maintenance", "admin"]}><MaintenanceEngineerDashboard /></RequireRole>} />
            <Route path="admin" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
            <Route path="admin/users" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
            <Route path="admin/models" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
            <Route path="admin/audit" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
            <Route path="admin/health" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
          </Route>

          {/* Backward compatibility for /dashboard/* redirecting to /app/* */}
          <Route
            path="/dashboard/*"
            element={
              <RequireSession>
                <DashboardShell />
              </RequireSession>
            }
          >
            <Route index element={<DashboardRoleDispatcher />} />
            <Route path="review" element={<RequireRole allowedRoles={["engineer", "manager", "admin"]}><ReviewQueuePage /></RequireRole>} />
            <Route path="review/:id" element={<RequireRole allowedRoles={["engineer", "manager", "admin"]}><AnalysisDetailPage /></RequireRole>} />
            <Route path="analysis/:id" element={<RequireRole allowedRoles={["engineer", "manager", "admin"]}><AnalysisDetailPage /></RequireRole>} />
            <Route path="maintenance" element={<RequireRole allowedRoles={["maintenance", "manager", "admin"]}><MaintenancePage /></RequireRole>} />
            <Route path="maintenance/:id" element={<RequireRole allowedRoles={["maintenance", "manager", "admin"]}><MaintenancePage /></RequireRole>} />
            <Route path="assets" element={<AssetsPage />} />
            <Route path="assets/:id" element={<AssetDetailRoute />} />
            <Route path="inspections" element={<RequireRole allowedRoles={["inspector", "engineer", "manager", "admin"]}><InspectionsPage /></RequireRole>} />
            <Route path="inspections/new" element={<RequireRole allowedRoles={["inspector", "manager", "admin"]}><InspectionNewPage /></RequireRole>} />
            <Route path="inspections/:id" element={<RequireRole allowedRoles={["inspector", "engineer", "manager", "admin"]}><InspectionDetailPage /></RequireRole>} />
            <Route path="reports" element={<RequireRole allowedRoles={["engineer", "manager", "admin"]}><ReportsPage /></RequireRole>} />
            <Route path="notifications" element={<NotificationsCenter />} />
            <Route path="map" element={<DamageMapPage />} />
            <Route path="analytics" element={<DamageAnalyticsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="inspector" element={<RequireRole allowedRoles={["inspector", "admin"]}><InspectorDashboard /></RequireRole>} />
            <Route path="engineer" element={<RequireRole allowedRoles={["engineer", "admin"]}><CivilEngineerDashboard /></RequireRole>} />
            <Route path="manager" element={<RequireRole allowedRoles={["manager", "admin"]}><InfrastructureManagerDashboard /></RequireRole>} />
            <Route path="maintenance-console" element={<RequireRole allowedRoles={["maintenance", "admin"]}><MaintenanceEngineerDashboard /></RequireRole>} />
            <Route path="admin" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
            <Route path="admin/users" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
            <Route path="admin/models" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
            <Route path="admin/audit" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
            <Route path="admin/health" element={<RequireRole allowedRoles={["admin"]}><AdministratorDashboard /></RequireRole>} />
          </Route>

          {/* 404 Catch-All */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>

        {/* Global Overlays */}
        <SessionTimeoutModal />
        <Toaster position="bottom-right" />
      </AppStoreProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}
