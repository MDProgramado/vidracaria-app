/**
 * Script local para validar a chave da OpenRouter SEM expor o valor.
 * Roda com: npx ts-node test_ai_key.ts  (ou: npm run test:ai)
 * Le a chave do .env e chama a API diretamente.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';

function loadKeyFromEnv(): string {
  const envPath = resolve(__dirname, '.env');
  const content = readFileSync(envPath, 'utf8');
  const m = content.match(/^OPENROUTER_API_KEY=(.+)$/m);
  if (!m) throw new Error('OPENROUTER_API_KEY não encontrada no .env');
  return m[1].trim().replace(/^["']|["']$/g, '');
}

async function main() {
  const key = loadKeyFromEnv();
  console.log('Chave carregada do .env. Últimos 4 chars:', key.slice(-4));
  console.log('Comprimento:', key.length);

  const base = 'https://openrouter.ai/api/v1';

  // 1. Validação de credencial
  for (const path of ['/auth/key', '/credits', '/api_key/limits']) {
    try {
      const r = await fetch(base + path, {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(30000),
      });
      const txt = await r.text();
      console.log(`${path} -> ${r.status}: ${txt.slice(0, 200)}`);
    } catch (e: any) {
      console.log(`${path} -> ERROR: ${e?.message}`);
    }
  }

  // 2. Chamada de chat real
  const models = ['openai/gpt-4o-mini', 'deepseek/deepseek-chat-v3-0324:free'];
  for (const model of models) {
    try {
      const r = await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'responda apenas com o JSON: {"ok":true}' }],
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(60000),
      });
      const txt = await r.text();
      console.log(`CHAT ${model} -> ${r.status}`);
      console.log('   ' + txt.slice(0, 300));
    } catch (e: any) {
      console.log(`CHAT ${model} -> ERROR: ${e?.message}`);
    }
  }
}

main().catch(console.error);