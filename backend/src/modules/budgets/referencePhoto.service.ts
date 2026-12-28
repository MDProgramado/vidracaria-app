import db from '../../config/database';
import { scoped, withCompany } from '../../shared/companyScope';
import { logger } from '../../shared/logger';
import { storage } from '../../shared/storage';

/**
 * Catálogo de fotos de referência (Fonte 1).
 *
 * Fotos reais mantidas pelo dono do negócio, categorizadas, usadas como
 * imagem de cada item do orçamento ("Projeto similar já entregue").
 * O item busca a foto da categoria compatível; se houver mais de uma,
 * usa a mais recente cadastrada.
 */

export interface ReferencePhoto {
  id: string;
  photo_url: string;
  category: string;
  material?: string | null;
  width_range?: string | null;
  height_range?: string | null;
  description?: string | null;
  created_at: string;
}

export interface ReferencePhotoInput {
  photo_url: string;
  category?: string;
  material?: string;
  width_range?: string;
  height_range?: string;
  description?: string;
}

// Categorias reconhecidas no negócio (alinhadas às templates de produto).
export const REFERENCE_CATEGORIES = [
  'GERAL',
  'BOX',
  'JANELA',
  'PORTA',
  'ESPELHO',
  'TAMPO_MESA',
  'SACADA',
  'GUARDA_CORPO',
  'FACHADA',
  'DIVISORIA',
  'COBERTURA',
] as const;

const GERAL = 'GERAL';

class ReferencePhotoService {
  /**
   * Busca a foto de referência mais recente para a categoria do item.
   * Se não houver para a categoria exata, tenta a categoria genérica "GERAL".
   * Retorna null quando não existe foto compatível (item fica sem imagem).
   */
  async findForItem(item: { category?: string | null; description?: string }): Promise<ReferencePhoto | null> {
    const category = normalizeCategory(item?.category) || deriveItemCategory(item?.description) || GERAL;

    const exact = await this.findMostRecent(category);
    if (exact) return exact;

    if (category !== GERAL) {
      return this.findMostRecent(GERAL);
    }
    return null;
  }

  /** Retorna a foto mais recente cadastrada para uma categoria (ou null). */
  private async findMostRecent(category: string): Promise<ReferencePhoto | null> {
    const row = await scoped('reference_photos')
      .where('category', category)
      .orderBy('created_at', 'desc')
      .first();
    return row ? (row as ReferencePhoto) : null;
  }

  async list(category?: string): Promise<ReferencePhoto[]> {
    let qb = scoped('reference_photos');
    if (category) qb = qb.where('category', category);
    const rows = await qb.orderBy('created_at', 'desc');
    return (rows as ReferencePhoto[]) || [];
  }

  async getById(id: string): Promise<ReferencePhoto | null> {
    const row = await scoped('reference_photos').where('id', id).first();
    return (row as ReferencePhoto) || null;
  }

  async create(data: ReferencePhotoInput): Promise<ReferencePhoto> {
    const [id] = await db('reference_photos').insert(withCompany({
      photo_url: data.photo_url,
      category: normalizeCategory(data.category) || GERAL,
      material: data.material || null,
      width_range: data.width_range || null,
      height_range: data.height_range || null,
      description: data.description || null,
    })).returning('id');

    const created = await this.getById(id.id || id);
    if (!created) throw new Error('Falha ao criar foto de referência');
    return created;
  }

  async update(id: string, data: Partial<ReferencePhotoInput>): Promise<ReferencePhoto | null> {
    const patch: any = {};
    if (data.category !== undefined) patch.category = normalizeCategory(data.category) || GERAL;
    if (data.material !== undefined) patch.material = data.material;
    if (data.width_range !== undefined) patch.width_range = data.width_range;
    if (data.height_range !== undefined) patch.height_range = data.height_range;
    if (data.description !== undefined) patch.description = data.description;

    const updated = await scoped('reference_photos')
      .where('id', id)
      .update(patch)
      .returning('*');
    return (updated[0] as ReferencePhoto) || null;
  }

  async delete(id: string): Promise<void> {
    const row = await scoped('reference_photos').where('id', id).first();
    if (!row) throw new Error('Foto de referência não encontrada');
    await scoped('reference_photos').where('id', id).del();
    // Best-effort: tenta apagar o arquivo do storage.
    storage.deleteFile(row.photo_url).catch(() => {});
    logger.info(`[ReferencePhoto] Removida foto de referência ${id}`);
  }
}

/** Normaliza a categoria para valor conhecido ou retorna a própria string. */
function normalizeCategory(category?: string | null): string | null {
  if (!category) return null;
  const c = category.trim().toUpperCase().replace(/\s+/g, '_');
  if (!c) return null;
  // Mantém categorias livres (dono pode cadastrar novas) normalizando espaço.
  return c;
}

/**
 * Deriva a categoria do item a partir da descrição (fallback quando o item
 * não possui categoria explícita cadastrada). Cobre os tipos do negócio.
 */
export function deriveItemCategory(description?: string | null): string | null {
  if (!description) return null;
  const d = description.toUpperCase();

  const rules: Array<[string, RegExp]> = [
    ['GUARDA_CORPO', /GUARDA[- ]?CORPO|GUARDACORPO|GC|MURO/i],
    ['FACHADA', /FACHADA|VITRINE|LOJA|COMERCIAL/i],
    ['SACADA', /SACADA|ENVIDRA[AÇC]AMENTO/i],
    ['COBERTURA', /COBERTURA|TELHADO|SKYLIGHT|CLARAB[OÓ]IA/i],
    ['DIVISORIA', /DIVIS[OÓ]RIA|DIVISION|PAINEL|BIOMBO/i],
    ['TAMPO_MESA', /TAMPO|MESA|BANCADA|NICHO/i],
    ['ESPELHO', /ESPELHO|MIRROR/i],
    ['BOX', /BOX|CABINE|CHUVEIRO|BANHEIRO/i],
    ['PORTA', /PORTA|DOOR/i],
    ['JANELA', /JANELA|MAXIM|MAXIMAR|VENEZIANA|ESQUADRIA/i],
  ];

  for (const [cat, re] of rules) {
    if (re.test(d)) return cat;
  }
  return null;
}

export const referencePhotoService = new ReferencePhotoService();
