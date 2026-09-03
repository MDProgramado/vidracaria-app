import { SeoHead } from '../../components/shared/SeoHead';
import { Link } from 'react-router-dom';
import { Briefcase } from 'lucide-react';

const PRIVACY_SECTIONS = [
  {
    title: '1. Controlador dos Dados',
    content: [
      'O controlador dos dados pessoais tratados por este serviço é o Vidraçaria OS, responsável pelo tratamento conforme a Lei nº 13.709/2018 (LGPD).',
    ],
  },
  {
    title: '2. Quais Dados Coletamos',
    content: [
      'Para o fornecimento dos nossos serviços (orçamentos, medições, instalações e gestão financeira), coletamos os seguintes dados pessoais:',
      '• Nome, telefone, e-mail;',
      '• CPF/CNPJ e endereço de instalação/cobrança;',
      '• Fotos do local de instalação;',
      '• Assinaturas digitais de conclusão de serviço;',
      '• Dados de navegação (cookies e páginas visitadas).',
    ],
  },
  {
    title: '3. Como Usamos Seus Dados',
    content: [
      'Utilizamos os dados coletados exclusivamente para as seguintes finalidades:',
      '• Elaboração e envio de orçamentos;',
      '• Comunicação e agendamento de visitas técnicas;',
      '• Execução de serviços e emissão de ordens de serviço (OS);',
      '• Emissão de garantias e suporte técnico pós-venda;',
      '• Processamento de pagamentos e obrigações fiscais;',
      '• Melhoria da experiência de uso do sistema.',
    ],
  },
  {
    title: '4. Base Legal do Tratamento',
    content: [
      'O tratamento dos seus dados é realizado com base nas seguintes hipóteses legais previstas na LGPD (art. 7º):',
      '• Execução de contrato — para a prestação dos serviços contratados;',
      '• Cumprimento de obrigação legal ou regulatória — para retenção de documentos fiscais;',
      '• Consentimento — para o uso de cookies não essenciais;',
      '• Legítimo interesse — para prevenção de fraudes e segurança do sistema.',
    ],
  },
  {
    title: '5. Compartilhamento de Dados',
    content: [
      'Não vendemos seus dados pessoais. Compartilhamos dados apenas quando necessário:',
      '• Com processadores de pagamento, para viabilizar transações financeiras;',
      '• Com autoridades públicas, quando exigido por lei;',
      '• Com provedores de infraestrutura (hospedagem, armazenamento em nuvem), sempre sob contrato de confidencialidade.',
    ],
  },
  {
    title: '6. Como Armazenamos e Protegemos Seus Dados',
    content: [
      'Os dados são armazenados em servidores seguros com criptografia em trânsito e em repouso. Adotamos medidas técnicas e organizacionais, incluindo controle de acesso, logging de auditoria e backups automáticos, para proteger suas informações contra acessos não autorizados, perda ou alteração.',
    ],
  },
  {
    title: '7. Direitos do Titular',
    content: [
      'Em conformidade com a LGPD, você possui os seguintes direitos:',
      '• Confirmação da existência de tratamento de dados;',
      '• Acesso aos seus dados pessoais;',
      '• Correção de dados incompletos, inexatos ou desatualizados;',
      '• Anonimização, bloqueio ou eliminação de dados desnecessários;',
      '• Portabilidade dos dados a outro fornecedor de serviço;',
      '• Revogação do consentimento;',
      '• Informação sobre compartilhamento de dados;',
      '• Eliminação dos dados pessoais, quando aplicável.',
    ],
  },
  {
    title: '8. Prazo de Armazenamento',
    content: [
      'Os dados estritamente necessários para o cumprimento de obrigações fiscais e legais (como comprovantes de pagamento e termos de garantia) serão mantidos pelo prazo legal de 5 anos. Demais dados serão eliminados ou anonimizados quando deixarem de ser necessários para as finalidades descritas nesta política.',
    ],
  },
  {
    title: '9. Cookies',
    content: [
      'Utilizamos cookies para operar de forma adequada o sistema e melhorar sua experiência de navegação. Você pode aceitar ou recusar cookies não essenciais através da nossa barra de consentimento. Cookies de segurança e de sessão são essenciais para o funcionamento do sistema.',
      'Exemplos de uso:',
      '• Cookies essenciais: manutenção da sessão de login e segurança;',
      '• Cookies de análise: Google Analytics, para compreender como o site é usado (somente com seu consentimento).',
    ],
  },
  {
    title: '10. Menores de Idade',
    content: [
      'Este serviço é destinado a maiores de 18 anos. Não coletamos intencionalmente dados de menores de idade. Se você é responsável por um menor e identificou dados coletados sem consentimento, entre em contato conosco para que possamos eliminá-los.',
    ],
  },
  {
    title: '11. Alterações nesta Política',
    content: [
      'Podemos atualizar esta Política de Privacidade periodicamente. Recomendamos a revisão regular desta página. Alterações significativas serão comunicadas através do sistema ou por e-mail. A data da última atualização estará sempre indicada no topo desta página.',
    ],
  },
  {
    title: '12. Contato do Encarregado (DPO)',
    content: [
      'Para exercer seus direitos, solicitar a exclusão, edição ou uma cópia dos seus dados, ou para qualquer dúvida sobre esta política, entre em contato com o nosso Encarregado de Proteção de Dados (DPO):',
      'E-mail: dpo@vidracariaos.com.br',
      'Responderemos dentro do prazo legal previsto pela LGPD.',
    ],
  },
];

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <SeoHead
        title="Política de Privacidade"
        description="Política de Privacidade e LGPD do Vidraçaria OS — como tratamos seus dados pessoais."
        path="/privacy"
      />
      <header className="bg-neutral-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
          <Link to="/" className="flex items-center gap-2 text-white font-bold text-lg mb-6">
            <Briefcase size={20} className="text-primary-400" />
            Vidraçaria OS
          </Link>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Política de Privacidade e LGPD
          </h1>
          <p className="mt-3 text-neutral-400">Última atualização: {new Date().toLocaleDateString('pt-BR')}</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="space-y-8">
          {PRIVACY_SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold text-neutral-900 mb-3">
                {section.title}
              </h2>
              <div className="space-y-2">
                {section.content.map((paragraph, index) => (
                  <p key={index} className="text-neutral-600 leading-relaxed">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-neutral-200">
          <div className="flex flex-col sm:flex-row gap-4">
            <Link to="/terms" className="text-primary-600 hover:text-primary-700 font-medium">
              Termos de Uso
            </Link>
            <Link to="/" className="text-primary-600 hover:text-primary-700 font-medium">
              &larr; Voltar para a página inicial
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}