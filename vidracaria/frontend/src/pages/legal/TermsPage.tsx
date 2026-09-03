import { SeoHead } from '../../components/shared/SeoHead';
import { Link } from 'react-router-dom';
import { Briefcase } from 'lucide-react';

const TERMS_SECTIONS = [
  {
    title: '1. Aceitação dos Termos',
    content:
      'Ao acessar e utilizar o Vidraçaria OS, você concorda com estes Termos de Uso e com a nossa Política de Privacidade. Se você não concorda com qualquer parte destes termos, não utilize o serviço.',
  },
  {
    title: '2. Descrição do Serviço',
    content:
      'O Vidraçaria OS é um sistema de gestão para vidraçarias e vidraceiros profissionais, oferecendo funcionalidades como orçamentos com inteligência artificial, kanban de produção, agenda de instalações, controle financeiro, emissão de notas fiscais e conformidade com a LGPD.',
  },
  {
    title: '3. Cadastro e Conta',
    content:
      'Para acessar o sistema, você deve fornecer informações verídicas e manter sua conta segura. Você é responsável por todas as atividades realizadas em sua conta e deve nos notificar imediatamente sobre qualquer uso não autorizado.',
  },
  {
    title: '4. Uso Aceitável',
    content:
      'Você concorda em não utilizar o serviço para atividades ilegais, fraudulentas ou que violem direitos de terceiros. É proibido tentar acessar áreas restritas, interferir na infraestrutura do sistema ou utilizar dados de outros usuários sem autorização.',
  },
  {
    title: '5. Propriedade Intelectual',
    content:
      'Todo o conteúdo do Vidraçaria OS — incluindo software, design, textos e logotipos — é de propriedade exclusiva da Vidraçaria OS ou de seus licenciantes. É proibida a reprodução, distribuição ou modificação sem autorização prévia por escrito.',
  },
  {
    title: '6. Limitação de Responsabilidade',
    content:
      'O serviço é fornecido &ldquo;no estado em que se encontra&rdquo;. Não nos responsabilizamos por perdas indiretas, incidentais ou consequenciais decorrentes do uso ou da impossibilidade de uso do sistema, exceto nos casos previstos em lei.',
  },
  {
    title: '7. Cancelamento e Suspensão',
    content:
      'Você pode cancelar sua conta a qualquer momento. Reservamo-nos o direito de suspender ou encerrar contas que violem estes Termos de Uso ou que representem risco para a segurança e integridade do sistema.',
  },
  {
    title: '8. Lei Aplicável',
    content:
      'Estes Termos de Uso são regidos pelas leis da República Federativa do Brasil, em especial pela Lei nº 13.709/2018 (LGPD) e pelo Código de Defesa do Consumidor. Eventuais disputas serão resolvidas no foro da comarca do prestador de serviços.',
  },
];

export function TermsPage() {
  return (
    <div className="min-h-screen bg-white">
      <SeoHead
        title="Termos de Uso"
        description="Termos de uso do Vidraçaria OS — sistema de gestão para vidraçarias."
        path="/terms"
      />
      <header className="bg-neutral-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
          <Link to="/" className="flex items-center gap-2 text-white font-bold text-lg mb-6">
            <Briefcase size={20} className="text-primary-400" />
            Vidraçaria OS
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