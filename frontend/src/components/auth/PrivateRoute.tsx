import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';

interface PrivateRouteProps {
  children: ReactNode;
}

export function PrivateRoute({ children }: PrivateRouteProps) {
  const { isAuthenticated, isInitializing, user } = useAuthStore();

  // Show spinner while checking session on page reload (F5)
  if (isInitializing) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-neutral-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-t-2 border-primary-600"></div>
          <span className="text-xs font-semibold text-neutral-500">Carregando sessão...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Senha temporária: nada abre antes da troca (etapa 5).
  if (user?.precisaTrocarSenha) {
    return <Navigate to="/trocar-senha" replace />;
  }

  return <>{children}</>;
}
