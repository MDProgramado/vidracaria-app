export function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto p-6 bg-white shadow rounded-lg mt-6">
      <h1 className="text-3xl font-bold mb-6">Política de Privacidade e LGPD</h1>
      
      <div className="space-y-6 text-gray-700">
        <section>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">1. Coleta de Dados</h2>
          <p>
            Para o fornecimento dos nossos serviços (orçamentos, medições e instalações), coletamos os seguintes dados pessoais:
            <strong> Nome, Telefone, CPF/CNPJ, Endereço de Instalação/Cobrança, Email, Fotos do local de instalação e Assinaturas digitais.</strong>
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">2. Finalidade da Coleta</h2>
          <p>
            Os dados coletados são utilizados exclusivamente para as seguintes finalidades:
          </p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>Elaboração e envio de orçamentos;</li>
            <li>Comunicação e agendamento de visitas técnicas;</li>
            <li>Execução de serviços e emissão de ordens de serviço (OS);</li>
            <li>Emissão de garantias e suporte técnico pós-venda;</li>
            <li>Processamento de pagamentos e obrigações fiscais.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">3. Prazo de Armazenamento</h2>
          <p>
            Os dados pessoais estritamente necessários para o cumprimento de obrigações fiscais e legais
            (como comprovantes de pagamento e termos de garantia) serão mantidos pelo prazo legal de <strong>5 anos</strong>.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">4. Seus Direitos (Deleção de Dados)</h2>
          <p>
            Em conformidade com a LGPD, você possui o direito de solicitar a <strong>anonimização</strong> e exclusão dos seus dados pessoais dos nossos sistemas. 
            Ao solicitar a exclusão:
          </p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>Seu nome, telefone e endereço serão permanentemente anonimizados;</li>
            <li>Suas fotos e assinaturas serão apagadas dos nossos servidores;</li>
            <li>O registro das suas transações financeiras será mantido sem identificação direta para cumprimentos fiscais.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">5. Contato do Encarregado (DPO)</h2>
          <p>
            Para exercer seus direitos de exclusão, edição ou solicitar uma cópia dos seus dados, entre em contato através do e-mail:
            <br />
            <a href="mailto:dpo@vidracaria.com" className="text-blue-600 hover:underline font-medium">dpo@vidracaria.com</a>
          </p>
        </section>
      </div>
    </div>
  );
}
