# Roadmap Vidraçaria OS (v2.0)

Este documento elenca as funcionalidades priorizadas para as próximas grandes atualizações do sistema, baseadas no impacto direto de vendas e na experiência da equipe de instalação.

## 🎯 Prioridade Alta (Impacto de Negócio Imediato)

### 1. App Nativo Offline-First para Instaladores (React Native)
- **O Problema:** Em locais de obra, frequentemente não há sinal de 4G. O app PWA web atual exige internet para abrir as rotas.
- **A Solução:** Um app nativo desenvolvido em React Native (usando WatermelonDB ou SQLite local) que faz o download da agenda do dia de manhã e sincroniza as fotos, assinaturas e finalizações automaticamente quando o celular encontrar Wi-Fi.
- **Esforço:** Alto (Desenvolvimento móvel + engine de sincronia).

### 2. Integração com WhatsApp Oficial (API Cloud)
- **O Problema:** Os orçamentos em PDF são baixados e enviados manualmente.
- **A Solução:** Envio automatizado. Quando o orçamento muda para "APROVADO", o sistema já envia o boleto/pix pelo WhatsApp. O sistema avisa o cliente 1 dia antes da instalação via mensagem automática ("Seu instalador chegará amanhã às 08h").
- **Esforço:** Médio (Integração com Meta API).

## 🚀 Prioridade Média (Inovação e Vendas)

### 3. Orçamento 100% por Comando de Voz via WhatsApp
- **O Problema:** O vendedor precisa abrir o sistema no computador ou celular para digitar "Box incolor 1x1...".
- **A Solução:** Integração onde o vidraceiro envia um áudio no WhatsApp do "Robô do Sistema", a inteligência (Whisper + Gemini) transcreve, processa na engine já existente de parser e devolve o PDF finalizado no próprio WhatsApp em 10 segundos.
- **Esforço:** Médio (Requer fila de processamento de áudio).

### 4. Portal do Cliente
- **O Problema:** Clientes ligam perguntando o status da obra.
- **A Solução:** Um link único por cliente onde ele pode ver o andamento (no estilo rastreamento de correio): `Pedido Recebido -> Vidro na Têmpera -> Agendado para Instalação`. O portal também exibiria os boletos.
- **Esforço:** Baixo/Médio (Apenas interface web consumindo a mesma API com token restrito).

## 🔭 Prioridade Baixa (Longo Prazo / Visão de Futuro)

### 5. Integração com AutoCAD/SketchUp Simplificada
- Geração automática de croquis em 2D baseados nas dimensões fornecidas no orçamento, para que o cortador/têmpera tenha o desenho exato (furações e recortes) em anexo no PDF de produção.

### 6. IA Analítica para Previsão de Inadimplência
- Analisar o histórico de pagamento de um cliente antes do vendedor fechar o pedido, avisando se há risco alto e exigindo maior porcentagem de "Sinal" na entrada.
