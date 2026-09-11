import React, { useState } from 'react';
import { Navigate, Outlet, Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { 
  LayoutDashboard, Users, LogOut, FileText, Briefcase, 
  Calendar as CalendarIcon, Wrench, DollarSign, Database,
  Menu, X, ChevronDown, Settings2, BarChart3, Package, Receipt, Bot, Images
} from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { getPageTitle } from '../../config/routeTitles';

interface NavItemProps {
  to: string;
  icon: any;
  label: string;
  currentPath: string;
  onNavigate: () => void;
}

function SidebarNavItem({ to, icon: Icon, label, currentPath, onNavigate }: NavItemProps) {
  const isActive = currentPath === to || (to !== '/' && currentPath.startsWith(to));
  return (
    <Link 
      to={to} 
      onClick={onNavigate}
      className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 text-sm font-medium border-l-2 min-h-[48px] active:scale-98
        ${isActive 
          ? 'bg-primary-50 text-primary-700 border-primary-500 font-bold' 
          : 'text-neutral-600 border-transparent hover:bg-neutral-100 hover:text-neutral-900'
        }`}
    >
      <Icon size={18} className={isActive ? "text-primary-600" : "text-neutral-500"} />
      {label}
    </Link>
  );
}

function hasRole(userRole: string | undefined, allowedRoles: string[]): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}

interface NavGroup {
  category?: string;
  items: Array<{ to: string; icon: any; label: string; roles?: string[] }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/dashboard/pricing', icon: BarChart3, label: 'Preços Praticados', roles: ['ADMIN', 'GERENTE'] }
    ]
  },
  {
    category: 'Comercial',
    items: [
      { to: '/clients', icon: Users, label: 'Clientes', roles: ['ADMIN', 'GERENTE', 'VENDEDOR'] },
      { to: '/budgets', icon: FileText, label: 'Orçamentos', roles: ['ADMIN', 'GERENTE', 'VENDEDOR'] },
      { to: '/budgets/new', icon: FileText, label: 'Novo Orçamento', roles: ['ADMIN', 'GERENTE', 'VENDEDOR'] },
      { to: '/config/templates', icon: Package, label: 'Modelos de Orçamento', roles: ['ADMIN', 'GERENTE', 'VENDEDOR'] },
      { to: '/config/reference-photos', icon: Images, label: 'Fotos de Referência', roles: ['ADMIN', 'GERENTE', 'VENDEDOR'] }
    ]
  },
  {
    category: 'Operações',
    items: [
      { to: '/kanban', icon: LayoutDashboard, label: 'Kanban de Produção', roles: ['ADMIN', 'GERENTE'] }
    ]
  },
  {
    items: [{ to: '/schedule', icon: CalendarIcon, label: 'Agenda' }]
  },
  {
    items: [
      { to: '/team', icon: Wrench, label: 'Equipe Técnica', roles: ['ADMIN', 'GERENTE'] },
      { to: '/finance', icon: DollarSign, label: 'Financeiro', roles: ['ADMIN', 'GERENTE'] },
      { to: '/fiscal/invoices', icon: Receipt, label: 'Notas Fiscais', roles: ['ADMIN', 'GERENTE'] }
    ]
  },
  {
    category: 'Administração',
    items: [
      { to: '/config/company', icon: Settings2, label: 'Dados da Empresa & Pix', roles: ['ADMIN', 'GERENTE'] },
      { to: '/users', icon: Users, label: 'Usuários do Sistema', roles: ['ADMIN'] },
      { to: '/config/ai-performance', icon: Bot, label: '🤖 Desempenho da IA', roles: ['ADMIN', 'GERENTE'] },
      { to: '/config/backup', icon: Database, label: 'Configurações & Backup', roles: ['ADMIN'] },
      { to: '/admin/gdpr', icon: Database, label: 'Painel LGPD', roles: ['ADMIN'] }
    ]
  }
];

function renderNavSection(group: NavGroup, userRole: string | undefined, currentPath: string, onClose: () => void) {
  const visibleItems = group.items.filter(item => !item.roles || hasRole(userRole, item.roles));
  if (visibleItems.length === 0) return null;

  return (
    <React.Fragment key={group.category || visibleItems[0].to}>
      {group.category && (
        <div className="pt-4 pb-2 px-3 text-xs font-semibold text-neutral-400 uppercase tracking-wider">
          {group.category}
        </div>
      )}
      {visibleItems.map(item => (
        <SidebarNavItem
          key={item.to}
          to={item.to}
          icon={item.icon}
          label={item.label}
          currentPath={currentPath}
          onNavigate={onClose}
        />
      ))}
    </React.Fragment>
  );
}

interface AppSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  user: any;
  currentPath: string;
}

function AppSidebar({ isOpen, onToggle, onClose, user, currentPath }: AppSidebarProps) {
  const userRole = user?.role;
  const userName = user?.name || '';
  const initialLetter = userName ? userName.charAt(0).toUpperCase() : 'U';

  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-neutral-900/50 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={onToggle}
        />
      )}

      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-neutral-200 flex flex-col
        transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className="h-14 flex items-center justify-between px-6 border-b border-neutral-200">
          <div className="flex items-center gap-2 text-neutral-900 font-semibold tracking-tight">
            <Briefcase size={20} className="text-primary-600" />
            <span>Vidraçaria System</span>
          </div>
          <button onClick={onToggle} className="lg:hidden text-neutral-500 hover:text-neutral-800">
            <X size={20} />
          </button>
        </div>
        
        <nav className="flex-1 overflow-y-auto p-4 space-y-1 custom-scrollbar">
          {NAV_GROUPS.map(group => renderNavSection(group, userRole, currentPath, onClose))}
        </nav>

        <div className="p-4 border-t border-neutral-200 bg-neutral-50/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm shrink-0">
                {initialLetter}
              </div>
              <div className="truncate">
                <p className="text-sm font-medium text-neutral-900 truncate">{userName}</p>
                <p className="text-xs text-neutral-500 truncate">{userRole}</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

interface AppHeaderProps {
  onToggleSidebar: () => void;
  pathname: string;
  user: any;
  onLogout: () => void;
}

function AppHeader({ onToggleSidebar, pathname, user, onLogout }: AppHeaderProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const userName = user?.name || '';

  return (
    <header className="h-14 bg-white border-b border-neutral-200 flex items-center justify-between px-4 lg:px-6 shrink-0">
      <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
        <button 
          onClick={onToggleSidebar}
          className="lg:hidden p-2.5 -ml-2 text-neutral-600 hover:bg-neutral-100 rounded-lg transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
          aria-label="Abrir Menu"
        >
          <Menu size={20} />
        </button>
        <h1 className="text-base sm:text-lg font-semibold text-neutral-800 tracking-tight truncate">{getPageTitle(pathname)}</h1>
      </div>
      
      <div className="flex items-center gap-3 shrink-0">
        <NotificationBell />
        
        <div className="relative">
          <button 
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-2 p-1.5 min-h-[44px] text-sm font-medium text-neutral-700 hover:text-neutral-900 transition-colors rounded-lg hover:bg-neutral-50"
          >
            <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-xs border border-primary-200">
              {userName.charAt(0).toUpperCase() || 'U'}
            </div>
            <span className="hidden sm:inline-block truncate max-w-[120px]">{userName}</span>
            <ChevronDown size={16} className={`text-neutral-400 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} />
          </button>
          
          {isProfileOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsProfileOpen(false)} />
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-neutral-200 z-50 py-1">
                <button 
                  onClick={() => { setIsProfileOpen(false); onLogout(); }}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors text-left font-medium"
                >
                  <LogOut size={16} />
                  Sair do Sistema
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function AppShell() {
  const { isAuthenticated, user, logout } = useAuthStore();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  if (!isAuthenticated && location.pathname !== '/') {
    return <Navigate to="/login" replace />;
  }

  if (!isAuthenticated) {
    return <Outlet />;
  }

  const toggleSidebar = () => setIsSidebarOpen(prev => !prev);
  const closeSidebar = () => setIsSidebarOpen(false);

  return (
    <div className="min-h-screen bg-neutral-50 flex overflow-hidden">
      <AppSidebar 
        isOpen={isSidebarOpen} 
        onToggle={toggleSidebar} 
        onClose={closeSidebar} 
        user={user} 
        currentPath={location.pathname} 
      />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <AppHeader 
          onToggleSidebar={toggleSidebar} 
          pathname={location.pathname} 
          user={user} 
          onLogout={logout} 
        />
        <div className="flex-1 overflow-auto p-4 lg:p-8 bg-neutral-50">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
