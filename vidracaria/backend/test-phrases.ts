import { parseBudgetText } from "./src/modules/budgets/parser";
import db from "./src/config/database";

async function run() {
  const phrases = [
    "Box 4 folhas 200x200 temperado 8mm com instalação",
    "Janela 2,50 x 2,40 comum 6mm",
    "Porta de correr vidro 2.10x2.10 temperado 10mm",
    "Preciso de um vidro"
  ];

  for (let i = 0; i < phrases.length; i++) {
    console.log(`\n--- TESTE ${i+1} ---`);
    console.log(`Frase: "${phrases[i]}"`);
    const result = await parseBudgetText(phrases[i]);
    console.log(JSON.stringify(result, null, 2));
  }

  await db.destroy();
}

run().catch(console.error);
