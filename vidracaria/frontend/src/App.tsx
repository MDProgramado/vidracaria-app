import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Suspense, lazy, useEffect } from 'react';
import { LoginPage } from './pages/auth/LoginPage';
import { LandingPage } from './pages/landing/LandingPage';
import { AppShell } from './components/layout/AppShell';
import { PrivateRoute } from './components/auth/PrivateRoute';
import { useAuthStore } from './stores/authStore';
import { trackPageView } from './config/analytics';
import { pushService } from './services/pushService';

// Lazy loaded pages
const ClientListPage = lazy(() => import('./pages/clients/ClientListPage').then(module => ({ default: module.ClientListPage })));
const ClientDetailPage = lazy(() => import('./pages/clients/ClientDetailPage').then(module => ({ default: module.ClientDetailPage })));
const GlassPricesPage = lazy(() => import('./pages/config/GlassPricesPage').then(module => ({ default: module.GlassPricesPage })));
const AccessoriesPage = lazy(() => import('./pages/config/AccessoriesPage').then(module => ({ default: module.AccessoriesPage })));
const LaborPage = lazy(() => import('./pages/config/LaborPage').then(module => ({ default: module.LaborPage })));
const TemplatesPage = lazy(() => import('./pages/config/TemplateCenterPage').then(module => ({ default: module.TemplateCenterPage })));
const CompanyPage = lazy(() => import('./pages/config/CompanyPage').then(module => ({ default: module.CompanyPage })));
const BackupPage = lazy(() => import('./pages/config/BackupPage').then(module => ({ default: module.BackupPage })));
const AuditPage = lazy(() => import('./pages/config/AuditPage').then(module => ({ default: module.AuditPage })));
const HealthPage = lazy(() => import('./pages/config/HealthPage').then(module => ({ default: module.HealthPage })));
const AiPerformancePage = lazy(() => import('./pages/config/AiPerformancePage').then(module => ({ default: module.AiPerformancePage })));
const ReferencePhotosPage = lazy(() => import('./pages/config/ReferencePhotosPage').then(module => ({ default: module.ReferencePhotosPage })));
const BudgetListPage = lazy(() => import('./pages/budgets/BudgetListPage').then(module => ({ default: module.BudgetListPage })));
const BudgetNewPage = lazy(() => import('./pages/budgets/BudgetNewPage').then(module => ({ default: module.BudgetNewPage })));
const BudgetViewPage = lazy(() => import('./pages/budgets/BudgetViewPage').then(module => ({ default: module.BudgetViewPage })));
const BudgetEditPage = lazy(() => import('./pages/budgets/BudgetEditPage').then(module => ({ default: module.BudgetEditPage })));
const VisitMeasurePage = lazy(() => import('./pages/visits/VisitMeasurePage').then(module => ({ default: module.VisitMeasurePage })));
const KanbanPage = lazy(() => import('./pages/production/KanbanPage').then(module => ({ default: module.KanbanPage })));
const PurchaseListPage = lazy(() => import('./pages/production/PurchaseListPage').then(module => ({ default: module.PurchaseListPage })));
const TeamPage = lazy(() => import('./pages/team/TeamPage').then(module => ({ default: module.TeamPage })));
const SchedulePage = lazy(() => import('./pages/schedule/SchedulePage').then(module => ({ default: module.SchedulePage })));
const InstallFinishPage = lazy(() => import('./pages/installs/InstallFinishPage').then(module => ({ default: module.InstallFinishPage })));
const FinancePage = lazy(() => import('./pages/finance/FinancePage').then(module => ({ default: module.FinancePage })));
const FiscalInvoicesPage = lazy(() => import('./pages/finance/FiscalInvoicesPage').then(module => ({ default: module.FiscalInvoicesPage })));
const PrivacyPage = lazy(() => import('./pages/legal/PrivacyPage').then(module => ({ default: module.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/legal/TermsPage').then(module => ({ default: module.TermsPage })));
const GdprDashboard = lazy(() => import('./pages/admin/GdprDashboard').then(module => ({ default: module.GdprDashboard })));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage').then(module => ({ default: module.DashboardPage })));
const PricingInsightsPage = lazy(() => import('./pages/dashboard/PricingInsightsPage').then(module => ({ default: module.PricingInsightsPage })));
const UsersPage = lazy(() => import('./pages/admin/UsersPage').then(module => ({ default: module.UsersPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then(module => ({ default: module.NotFoundPage })));
const ServicesPage = lazy(() => import('./pages/landing/ServicesPage').then(module => ({ default: module.ServicesPage })));
const ContactPage = lazy(() => import('./pages/landing/ContactPage').then(module => ({ default: module.ContactPage })));

// Loading Fallback
const PageLoading = () => (
  <div className="flex h-full min-h-[50vh] items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-blue-500"></div>
  </div>
);

import { ResponsiveTester } from './components/dev/ResponsiveTester';

function IndexRoute() {
  const { isAuthenticated, isInitializing } = useAuthStore();

  if (isInitializing) return <PageLoading />;
  if (!isAuthenticated) return <LandingPage />;

  return (
    <Suspense fallback={<PageLoading />}>
      <DashboardPage />
    </Suspense>
  );
}

function App() {
  const checkAuthSession = useAuthStore((state) => state.checkAuthSession);
  const location = useLocation();

  useEffect(() => {
    checkAuthSession();
  }, [checkAuthSession]);

  // Pre-register service worker for push notifications (no permission request)
  useEffect(() => {
    pushService.registerServiceWorker().catch(() => {});
  }, []);

  useEffect(() => {
    trackPageView(location.pathname + location.search);
  }, [location]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* Página pública: landing page para não autenticados, dashboard para autenticados */}
      <Route path="/servicos" element={<Suspense fallback={<PageLoading />}><ServicesPage /></Suspense>} />
      <Route path="/contato" element={<Suspense fallback={<PageLoading />}><ContactPage /></Suspense>} />
      <Route path="/privacy" element={<Suspense fallback={<PageLoading />}><PrivacyPage /></Suspense>} />
      <Route path="/terms" element={<Suspense fallback={<PageLoading />}><TermsPage /></Suspense>} />

      {/* Rotas Protegidas dentro do AppShell */}
      <Route path="/" element={<AppShell />}>
        <Route index element={<IndexRoute />} />
        <Route path="dashboard/pricing" element={<PrivateRoute><Suspense fallback={<PageLoading />}><PricingInsightsPage /></Suspense></PrivateRoute>} />
        <Route path="clients" element={<PrivateRoute><Suspense fallback={<PageLoading />}><ClientListPage /></Suspense></PrivateRoute>} />
        <Route path="clients/:id" element={<PrivateRoute><Suspense fallback={<PageLoading />}><ClientDetailPage /></Suspense></PrivateRoute>} />

        {/* Config Routes */}
        <Route path="config/glass-prices" element={<PrivateRoute><Suspense fallback={<PageLoading />}><GlassPricesPage /></Suspense></PrivateRoute>} />
        <Route path="config/accessories" element={<PrivateRoute><Suspense fallback={<PageLoading />}><AccessoriesPage /></Suspense></PrivateRoute>} />
        <Route path="config/labor" element={<PrivateRoute><Suspense fallback={<PageLoading />}><LaborPage /></Suspense></PrivateRoute>} />
        <Route path="config/templates" element={<PrivateRoute><Suspense fallback={<PageLoading />}><TemplatesPage /></Suspense></PrivateRoute>} />
        <Route path="config/company" element={<PrivateRoute><Suspense fallback={<PageLoading />}><CompanyPage /></Suspense></PrivateRoute>} />
        <Route path="config/backup" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BackupPage /></Suspense></PrivateRoute>} />
        <Route path="config/audit" element={<PrivateRoute><Suspense fallback={<PageLoading />}><AuditPage /></Suspense></PrivateRoute>} />
        <Route path="config/health" element={<PrivateRoute><Suspense fallback={<PageLoading />}><HealthPage /></Suspense></PrivateRoute>} />
        <Route path="config/ai-performance" element={<PrivateRoute><Suspense fallback={<PageLoading />}><AiPerformancePage /></Suspense></PrivateRoute>} />
        <Route path="config/reference-photos" element={<PrivateRoute><Suspense fallback={<PageLoading />}><ReferencePhotosPage /></Suspense></PrivateRoute>} />

        {/* Budget Routes */}
        <Route path="budgets" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BudgetListPage /></Suspense></PrivateRoute>} />
        <Route path="budgets/new" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BudgetNewPage /></Suspense></PrivateRoute>} />
        <Route path="budgets/:id" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BudgetViewPage /></Suspense></PrivateRoute>} />
        <Route path="budgets/:id/edit" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BudgetEditPage /></Suspense></PrivateRoute>} />

        <Route path="users" element={<PrivateRoute><Suspense fallback={<PageLoading />}><UsersPage /></Suspense></PrivateRoute>} />
        {/* Production Routes */}
        <Route path="kanban" element={<PrivateRoute><Suspense fallback={<PageLoading />}><KanbanPage /></Suspense></PrivateRoute>} />
        <Route path="purchases" element={<PrivateRoute><Suspense fallback={<PageLoading />}><PurchaseListPage /></Suspense></PrivateRoute>} />
        <Route path="production/:orderId/purchase-list" element={<PrivateRoute><Suspense fallback={<PageLoading />}><PurchaseListPage /></Suspense></PrivateRoute>} />
        <Route path="orders/:orderId/purchase-list" element={<PrivateRoute><Suspense fallback={<PageLoading />}><PurchaseListPage /></Suspense></PrivateRoute>} />

        {/* Service Routes */}
        <Route path="visits/:id/measure" element={<PrivateRoute><Suspense fallback={<PageLoading />}><VisitMeasurePage /></Suspense></PrivateRoute>} />
        <Route path="installs/:id/finish" element={<PrivateRoute><Suspense fallback={<PageLoading />}><InstallFinishPage /></Suspense></PrivateRoute>} />

        {/* Team and Schedule Routes */}
        <Route path="team" element={<PrivateRoute><Suspense fallback={<PageLoading />}><TeamPage /></Suspense></PrivateRoute>} />
        <Route path="schedule" element={<PrivateRoute><Suspense fallback={<PageLoading />}><SchedulePage /></Suspense></PrivateRoute>} />

        {/* Finance */}
        <Route path="finance" element={<PrivateRoute><Suspense fallback={<PageLoading />}><FinancePage /></Suspense></PrivateRoute>} />
        <Route path="fiscal/invoices" element={<PrivateRoute><Suspense fallback={<PageLoading />}><FiscalInvoicesPage /></Suspense></PrivateRoute>} />

        {/* Admin / LGPD */}
        <Route path="admin/gdpr" element={<PrivateRoute><Suspense fallback={<PageLoading />}><GdprDashboard /></Suspense></PrivateRoute>} />
      </Route>

      <Route path="*" element={<Suspense fallback={<PageLoading />}><NotFoundPage /></Suspense>} />
    </Routes>
  );
}

function AppWithRouter() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ResponsiveTester />
      <App />
    </BrowserRouter>
  );
}

export default AppWithRouter;