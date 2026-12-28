import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// O site público deixou de ser da KM Vidraçaria. Nada da marca, do telefone ou
// da cidade dela pode sobrar nas páginas públicas. O domínio
// (xn--kmvidraaria-s9a) continua de propósito e não casa com nenhum padrão.
const PROIBIDOS = [/KM Vidra/i, /\bKM\b/, /98810-?7367/, /71988107367/, /km_vidracaria/i, /kmvidracaria/i, /Salvador/];

const raiz = path.resolve(__dirname, '../..');

function arquivosDe(pasta: string): string[] {
  const abs = path.join(raiz, pasta);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(pasta, e.name);
    if (e.isDirectory()) return arquivosDe(rel);
    return /\.(tsx?|html|json|txt)$/.test(e.name) ? [rel] : [];
  });
}

const ARQUIVOS = [
  'index.html',
  'public/manifest.json',
  'public/llms.txt',
  'src/config/site.ts',
  'src/config/routeTitles.ts',
  'src/App.tsx',
  ...arquivosDe('src/pages/landing'),
  ...arquivosDe('src/components/landing').filter((f) => !f.includes('__tests__')),
  ...arquivosDe('src/pages/legal'),
];

describe('site público sem a marca da KM', () => {
  it.each(ARQUIVOS)('%s não tem marca, telefone nem cidade da KM', (arq) => {
    const texto = fs.readFileSync(path.join(raiz, arq), 'utf8');
    for (const re of PROIBIDOS) expect(texto, `${arq} casa com ${re}`).not.toMatch(re);
  });

  it('a pasta public/portfolio (fotos de obras da KM) não existe mais', () => {
    expect(fs.existsSync(path.join(raiz, 'public/portfolio'))).toBe(false);
  });

  it('as rotas antigas /servicos e /contato levam para a página inicial', () => {
    const app = fs.readFileSync(path.join(raiz, 'src/App.tsx'), 'utf8');
    expect(app).toMatch(/path="\/servicos"\s+element={<Navigate to="\/" replace \/>}/);
    expect(app).toMatch(/path="\/contato"\s+element={<Navigate to="\/" replace \/>}/);
  });

  it('a imagem de prévia do link tem endereço completo (WhatsApp não roda JS)', () => {
    const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
    for (const prop of ['property="og:image"', 'name="twitter:image"']) {
      const m = html.match(new RegExp(`<meta ${prop} content="([^"]+)"`));
      expect(m?.[1], prop).toBe('https://xn--kmvidraaria-s9a.com.br/og-image.png');
    }
  });
});

