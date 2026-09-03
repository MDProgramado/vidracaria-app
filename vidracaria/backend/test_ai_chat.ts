import { readFileSync } from 'fs';
import { resolve } from 'path';

const env = readFileSync(resolve(__dirname, '.env'), 'utf8');
const key = env.match(/^OPENROUTER_API_KEY=(.+)$/m)![1].trim();
const model = env.match(/^OPENROUTER_MODEL=(.+)$/m)![1].trim();

console.log('Modelo:', model);

async function test() {
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: 'responda apenas JSON: {"vidro":"temperado 8mm","price":120}' }],
      response_format: { type: 'json_object' },
    }),
  });
  const d = await r.json();
  console.log('Status:', r.status);
  console.log('Resposta:', (d as any).choices?.[0]?.message?.content);
}

test().catch(console.error);