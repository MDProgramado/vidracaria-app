import { SeoHead } from '../../components/shared/SeoHead';
import { Link } from 'react-router-dom';
import { GlassWater } from 'lucide-react';

const TERMS_SECTIONS = [
  {
    title: '1. Aceitação dos Termos',
    content:
      'Ao acessar e utilizar o site da KM Vidraçaria, você concorda com estes Termos de Uso e com a nossa Política de Privacidade. Se você não concorda com qualquer parte destes termos, não utilize o serviço.',
  },
  {
    title: '2. Descrição do Serviço',
    content:
      'A KM Vidraçaria oferece serviços de fabricação e instalação de vidros e esquadrias, incluindo box de banheiro, vidro temperado, portas, janelas, espelhos, fachadas e esquadrias de alumínio, com atendimento em Salvador/BA e região.',
  },
  {
    title: '3. Orçamentos e Contratação',
    content:
      'Os orçamentos fornecidos pelo WhatsApp ou e-mail são estimativas que podem variar após a medição no local. O serviço é considerado contratado mediante aceite do orçamento e agendamento da medição/instalação.',
  },
  {
    title: '4. Propriedade Intelectual',
    content:
      'Todo o conteúdo deste site — incluindo textos, imagens e logotipos — é de propriedade exclusiva da KM Vidraçaria. É proibida a reprodução, distribuição ou modificação sem autorização prévia por escrito.',
  },
  {
    title: '5. Limitação de Responsabilidade',
    content:
      'As informações apresentadas neste site têm caráter informativo. Não nos responsabilizamos por decisões tomadas com base exclusivamente nas informações aqui contidas, exceto nos casos previstos em lei.',
  },
  {
    title: '6. Lei Aplicável',
    content:
      'Estes Termos de Uso são regidos pelas leis da República Federativa do Brasil, em especial pelo Código de Defesa do Consumidor e pela Lei nº 13.709/2018 (LGPD). Eventuais disputas serão resolvidas no foro da comarca de Salvador/BA.',
  },
];

export function TermsPage() {
  return (
    <div className="min-h-screen bg-white">
      <SeoHead
        title="Termos de Uso"
        description="Termos de uso do site da KM Vidraçaria — serviços de vidraçaria em Salvador/BA."
        path="/terms"
      />
      <header className="bg-neutral-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
          <Link to="/" className="flex items-center gap-2 text-white font-bold text-lg mb-6">
            <GlassWater size={20} className="text-primary-400" />
            KM Vidraçaria
          </Link>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Termos de Uso
          </h1>
          <p className="mt-3 text-neutral-400">Última atualização: {new Date().toLocaleDateString('pt-BR')}</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="space-y-8">
          {TERMS_SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold text-neutral-900 mb-2">
                {section.title}
              </h2>
              <p
                className="text-neutral-600 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: section.content }}
              />
            </section>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-neutral-200">
          <Link to="/" className="text-primary-600 hover:text-primary-700 font-medium">
            &larr; Voltar para a página inicial
          </Link>
        </div>
      </main>
    </div>
  );
}