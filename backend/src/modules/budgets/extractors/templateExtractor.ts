import { scoped } from "../../../shared/companyScope";

export async function findTemplate(productType: { type: string; subtype: string } | null) {
  if (!productType) return null;
  
  let nameLike = "";
  if (productType.type === 'BOX') {
    if (productType.subtype === 'CANTO') nameLike = 'Box de Canto%';
    else if (productType.subtype === 'CORRER_4F') nameLike = 'Box de Correr 4%';
    else nameLike = 'Box de Correr 2%';
  } else if (productType.type === 'JANELA') {
    if (productType.subtype === 'ABRIR') nameLike = '%Abrir%';
    else if (productType.subtype === 'CORRER_4F') nameLike = '%4 Folhas%';
    else nameLike = '%2 Folhas%';
  }

  let query = scoped('product_templates')
    .where('category', productType.type)
    .where('is_active', true);

  if (nameLike) {
    query = query.andWhere('name', 'like', nameLike);
  }

  const template = await query.first();
  return template || null;
}
