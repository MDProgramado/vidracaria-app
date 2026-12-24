import { Link } from 'react-router-dom';
import { FileQuestion, Home, ArrowLeft } from 'lucide-react';
import { SeoHead } from '../components/shared/SeoHead';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4">
      <SeoHead title="Página não encontrada" description="A página que você procura não existe ou foi movida." noIndex />
      <div className="text-center max-w-lg">
        <div className="flex justify-center mb-8">
          <div className="w-24 h-24 rounded-3xl bg-neutral-100 flex items-center justify-center">
            <FileQuestion size={48} className="text-neutral-400" />
          </div>
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold text-neutral-900 tracking-tight">
          404
        </h1>
        <p className="mt-3 text-xl font-semibold text-neutral-700">
          Página não encontrada
        </p>
        <p className="mt-3 text-neutral-500 leading-relaxed">
          A página que você procura não existe, foi movida ou está indisponível.
          Verifique o endereço digitado ou volte para a página inicial.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition-all duration-200 min-h-[44px]"
          >
            <Home size={18} />
            Voltar para a página inicial
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 border border-neutral-300 text-neutral-700 font-medium rounded-xl hover:bg-neutral-50 transition-all duration-200 min-h-[44px]"
          >
            <ArrowLeft size={18} />
            Acessar o sistema
          </Link>
        </div>
      </div>
    </div>
  );
}