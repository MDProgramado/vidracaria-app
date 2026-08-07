import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { LoginPage } from './pages/auth/LoginPage';
import { AppShell } from './components/layout/AppShell';
import { PrivateRoute } from './components/auth/PrivateRoute';

// Lazy loaded pages
const ClientListPage = lazy(() => import('./pages/clients/ClientListPage').then(module => ({ default: module.ClientListPage })));
const ClientDetailPage = lazy(() => import('./pages/clients/ClientDetailPage').then(module => ({ default: module.ClientDetailPage })));
const GlassPricesPage = lazy(() => import('./pages/config/GlassPricesPage').then(module => ({ default: module.GlassPricesPage })));
const AccessoriesPage = lazy(() => import('./pages/config/AccessoriesPage').then(module => ({ default: module.AccessoriesPage })));
const LaborPage = lazy(() => import('./pages/config/LaborPage').then(module => ({ default: module.LaborPage })));
const TemplatesPage = lazy(() => import('./pages/config/TemplatesPage').then(module => ({ default: module.TemplatesPage })));
const CompanyPage = lazy(() => import('./pages/config/CompanyPage').then(module => ({ default: module.CompanyPage })));
const BackupPage = lazy(() => import('./pages/config/BackupPage').then(module => ({ default: module.BackupPage })));
const AuditPage = lazy(() => import('./pages/config/AuditPage').then(module => ({ default: module.AuditPage })));
const HealthPage = lazy(() => import('./pages/config/HealthPage').then(module => ({ default: module.HealthPage })));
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
const PrivacyPage = lazy(() => import('./pages/legal/PrivacyPage').then(module => ({ default: module.PrivacyPage })));
const GdprDashboard = lazy(() => import('./pages/admin/GdprDashboard').then(module => ({ default: module.GdprDashboard })));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage').then(module => ({ default: module.DashboardPage })));
const UsersPage = lazy(() => import('./pages/admin/UsersPage').then(module => ({ default: module.UsersPage })));

// Loading Fallback
const PageLoading = () => (
  <div className="flex h-full min-h-[50vh] items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-blue-500"></div>
  </div>
);function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        
        {/* Rotas Protegidas dentro do AppShell */}
        <Route path="/" element={<AppShell />}>
          <Route index element={<Suspense fallback={<PageLoading />}><DashboardPage /></Suspense>} />
          <Route path="clients" element={<PrivateRoute><Suspense fallback={<PageLoading />}><ClientListPage /></Suspense></PrivateRoute>} />
          <Route path="clients/:id" element={<Suspense fallback={<PageLoading />}><ClientDetailPage /></Suspense>} />
          
          {/* Config Routes */}
          <Route path="config/glass-prices" element={<PrivateRoute><Suspense fallback={<PageLoading />}><GlassPricesPage /></Suspense></PrivateRoute>} />
          <Route path="config/accessories" element={<PrivateRoute><Suspense fallback={<PageLoading />}><AccessoriesPage /></Suspense></PrivateRoute>} />
          <Route path="config/labor" element={<PrivateRoute><Suspense fallback={<PageLoading />}><LaborPage /></Suspense></PrivateRoute>} />
          <Route path="config/templates" element={<PrivateRoute><Suspense fallback={<PageLoading />}><TemplatesPage /></Suspense></PrivateRoute>} />
          <Route path="config/company" element={<PrivateRoute><Suspense fallback={<PageLoading />}><CompanyPage /></Suspense></PrivateRoute>} />
          <Route path="config/backup" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BackupPage /></Suspense></PrivateRoute>} />
          <Route path="config/audit" element={<PrivateRoute><Suspense fallback={<PageLoading />}><AuditPage /></Suspense></PrivateRoute>} />
          <Route path="config/health" element={<PrivateRoute><Suspense fallback={<PageLoading />}><HealthPage /></Suspense></PrivateRoute>} />

          {/* Budget Routes */}
          <Route path="budgets/new" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BudgetNewPage /></Suspense></PrivateRoute>} />
          <Route path="budgets/:id" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BudgetViewPage /></Suspense></PrivateRoute>} />
          <Route path="budgets/:id/edit" element={<PrivateRoute><Suspense fallback={<PageLoading />}><BudgetEditPage /></Suspense></PrivateRoute>} />

          <Route path="users" element={<PrivateRoute><Suspense fallback={<PageLoading />}><UsersPage /></Suspense></PrivateRoute>} />
          {/* Production Routes */}
          <Route path="kanban" element={<PrivateRoute><Suspense fallback={<PageLoading />}><KanbanPage /></Suspense></PrivateRoute>} />
          <Route path="purchases" element={<PrivateRoute><Suspense fallback={<PageLoading />}><PurchaseListPage /></Suspense></PrivateRoute>} />

          {/* Service Routes */}
          <Route path="visits/:id/measure" element={<PrivateRoute><Suspense fallback={<PageLoading />}><VisitMeasurePage /></Suspense></PrivateRoute>} />
          <Route path="installs/:id/finish" element={<PrivateRoute><Suspense fallback={<PageLoading />}><InstallFinishPage /></Suspense></PrivateRoute>} />

          {/* Team and Schedule Routes */}
          <Route path="team" element={<PrivateRoute><Suspense fallback={<PageLoading />}><TeamPage /></Suspense></PrivateRoute>} />
          <Route path="schedule" element={<PrivateRoute><Suspense fallback={<PageLoading />}><SchedulePage /></Suspense></PrivateRoute>} />

          {/* Finance */}
          <Route path="finance" element={<PrivateRoute><Suspense fallback={<PageLoading />}><FinancePage /></Suspense></PrivateRoute>} />
          
          {/* Admin / LGPD */}
          <Route path="admin/gdpr" element={<PrivateRoute><Suspense fallback={<PageLoading />}><GdprDashboard /></Suspense></PrivateRoute>} />
        </Route>

        <Route path="/privacy" element={<Suspense fallback={<PageLoading />}><PrivacyPage /></Suspense>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
