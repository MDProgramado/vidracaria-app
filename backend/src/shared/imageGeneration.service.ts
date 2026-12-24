/**
 * Geração de preview (Fonte 2) — imagem do resultado no ambiente real do cliente.
 *
 * Usa a capacidade de EDIÇÃO de imagem do OpenRouter (openai/gpt-image-2):
 * envia a foto real do ambiente como base e pede para aplicar o item do
 * orçamento. NUNCA gera do zero apenas com texto.
 *
 * Este módulo NUNCA é chamado dentro de pdfGenerator.ts — roda como job
 * assíncrono (ver imageGenerationJob.ts).
 */
import { logger } from './logger';

const OPENROUTER_IMAGES_URL = 'https://openrouter.ai/api/v1/images/generations';
// Modelo específico para esta chamada (geração de imagem).
// Mantém o modelo de texto (openai/gpt-4o-mini) inalterado para os demais usos.
const IMAGE_MODEL = process.env.OPENROUTER_IMAGE_MODEL || 'openai/gpt-image-2';
const REQUEST_TIMEOUT_MS = 120000;

export interface ImageGenerationResult {
  b64: string;     // imagem base64
  contentType: string; // ex.: image/png, image/webp, image/jpeg
}

/**
 * Gera o preview editando a foto base do ambiente.
 *
 * @param baseImageBase64   Data URL (ou base64 puro) da foto real anexada.
 * @param prompt            Instrução em português descrevendo o que aplicar.
 * @throws                  Se o provedor/não configurado ou a API falhar.
 */
export async function generateItemPreview(
  baseImageBase64: string,
  prompt: string
): Promise<ImageGenerationResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const provider = (process.env.AI_PROVIDER || 'openrouter').toLowerCase();

  if (provider !== 'openrouter') {
    throw new Error('Geração de imagem requer AI_PROVIDER=openrouter');
  }
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY não configurada para geração de imagem');
  }

  const imageDataUrl = toDataUrl(baseImageBase64);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(OPENROUTER_IMAGES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        prompt,
        image: imageDataUrl,
        n: 1,
        size: 'auto',
        response_format: 'b64_json',
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`OpenRouter retornou ${response.status}: ${body.slice(0, 300)}`);
    }

    const data = await response.json();
    const item = data?.data?.[0];
    const b64 = item?.b64_json || item?.b64;
    if (!b64) {
      throw new Error('Resposta da geração de imagem sem conteúdo (b64)');
    }

    // Detecta o content type a partir do campo fornecido ou da b64.
    const contentType = item?.content_type || detectContentType(b64) || 'image/png';

    logger.info(`[ImageGen] Preview gerado via ${IMAGE_MODEL} (${contentType})`);
    return { b64, contentType };
  } finally {
    clearTimeout(timer);
  }
}

/** Converte base64 puro em data URL (o OpenRouter espera data URL). */
function toDataUrl(input: string): string {
  if (input.startsWith('data:')) return input;
  // Sem MIME conhecido, tenta um palpite PNG (o sharp/upload preserva o tipo na coluna).
  return `data:image/png;base64,${input}`;
}

/** Detecta MIME a partir do header da base64 (leve, por extensão mágica). */
function detectContentType(b64: string): string | null {
  const start = b64.slice(0, 24);
  if (start.startsWith('/9j/')) return 'image/jpeg';
  if (start.startsWith('iVBORw0KGgo')) return 'image/png';
  if (start.startsWith('UklGR')) return 'image/webp';
  if (start.startsWith('RIFF') || start.includes('R0lGOD')) return 'image/gif';
  return null;
}
