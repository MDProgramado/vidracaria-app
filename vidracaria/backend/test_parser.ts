import { parseBudgetText } from './src/modules/budgets/parser';
import db from './src/config/database';

async function runTests() {
  const tests = [
    "Box 4 folhas 200x200 temperado 8mm com instalação",
    "Janela 2,50 x 2,40 comum 6mm",
    "Porta de correr vidro 2.10x2.10 temperado 10mm",
    "Preciso de um vidro"
  ];

  console.log("=== INICIANDO TESTES DO PARSER ===");
  
  for (const text of tests) {
    console.log(`\n> TEXTO: "${text}"`);
    const result = await parseBudgetText(text);
    console.log(JSON.stringify(result, null, 2));
  }
  
  process.exit(0);
}

runTests().catch(console.error);
