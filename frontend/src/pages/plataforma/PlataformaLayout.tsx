import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { usePlataformaStore } from '../../stores/plataformaStore';

const LINK = 'px-3 py-2 rounded-lg text-sm font-medium';
const linkAtivo = ({ isActive }: { isActive: boolean }) =>
  `${LINK} ${isActive ? 'bg-primary-50 text-primary-700' : 'text-neutral-600 hover:bg-neutral-100'}`;

/** Moldura do painel. Sem o token da plataforma, volta para o login do painel. */
export function PlataformaLayout() {
  const { token, admin, sair } = usePlataformaStore();
  const navigate = useNavigate();

  if (!token) {
    return <Navigate to="/plataforma/login" replace />;
  }

  const sairDoPainel = () => {
    sair();
    navigate('/plataforma/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="font-bold text-neutral-900 mr-4">Painel da plataforma</span>
          <nav className="flex gap-1">
            <NavLink to="/plataforma" end className={linkAtivo}>Vidraçarias</NavLink>
            <NavLink to="/plataforma/saude" className={linkAtivo}>Saúde do sistema</NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {admin && <span className="text-sm text-neutral-500 hidden sm:inline">{admin.email}</span>}
            <button type="button" onClick={sairDoPainel} className={`${LINK} text-neutral-600 hover:bg-neutral-100`}>Sair</button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
