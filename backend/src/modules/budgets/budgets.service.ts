import db from "../../config/database";
import { parseBudgetText } from "./parser";
import { Calculator } from "./calculator";
import Decimal from "decimal.js";
import { UpdateBudgetDTO, UpdateBudgetStatusDTO } from "./budgets.schema";
import { serializeDecimal } from "../../shared/serializeDecimal";
import { GlassItemHandler } from "./handlers/GlassItemHandler";
import { AccessoryItemHandler } from "./handlers/AccessoryItemHandler";
import { LaborItemHandler } from "./handlers/LaborItemHandler";
import { ItemHandler, HandlerContext, CalculatedBudgetItem } from "./handlers/types";
import { suggestPrices, ExtractedParams } from "../../shared/ai.service";
import { recordFeedback } from "../../shared/aiLearning.service";
import { sanitizeSearchText } from "../../shared/rag.service";
import { scoped, withCompany } from "../../shared/companyScope";

export class BudgetService {
  private handlers: Record<string, ItemHandler> = {
    VIDRO: new GlassItemHandler(),
    ACESSORIO: new AccessoryItemHandler(),
    MAO_DE_OBRA: new LaborItemHandler(),
  };

  private async fetchParameters(): Promise<Record<string, any>> {
    const paramsRows = await scoped('system_parameters').select('key', 'value');
    const parameters: Record<string, any> = {};
    for (const p of paramsRows) {
      parameters[p.key] = p.value;
    }
    return parameters;
  }

private getProfile(parameters: Record<string, any>): string {
    const raw = parameters.price_profile;
    if (raw) {
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (parsed === 'ECONOMICO' || parsed === 'PREMIUM' || parsed === 'PADRAO') return parsed;
      } catch {
        if (raw === 'ECONOMICO' || raw === 'PREMIUM' || raw === 'PADRAO') return raw;
      }
    }
    return 'PADRAO';
  }

  private async fetchCompanyProfile(): Promise<string | null> {
    try {
      const company = await scoped('company_settings').first();
      const profile = company?.price_profile;
      if (profile === 'ECONOMICO' || profile === 'PREMIUM' || profile === 'PADRAO') return profile;
    } catch {
      // coluna pode não existir em ambientes antigos
    }
    return null;
  }

  private async buildSuggestionParams(parsed: any): Promise<ExtractedParams> {
    let espessura_mm: number | null = null;
    if (parsed.glass_type_id) {
      const glass = await scoped('glass_prices').where('id', parsed.glass_type_id).first();
      espessura_mm = Number(glass?.thickness_mm ?? null) || null;
    }

    let acessorios_extra: string[] = [];
    if (parsed.template_id) {
      const templateItems = await scoped('template_items')
        .where('template_id', parsed.template_id)
        .where('item_type', 'ACESSORIO');
      acessorios_extra = [];
      for (const ti of templateItems) {
        if (ti.product_id) {
          const acc = await scoped('accessories').where('id', ti.product_id).first();
          if (acc?.name) acessorios_extra.push(acc.name);
        }
      }
    }

    return {
      tipo_produto: parsed.product_type ?? null,
      subtipo: parsed.subtype ?? null,
      largura_cm: parsed.width_cm ?? null,
      altura_cm: parsed.height_cm ?? null,
      tipo_vidro: parsed.glass_name ?? null,
      espessura_mm,
      acessorios_extra,
      inclui_mao_de_obra: Boolean(parsed.include_labor),
    };
  }

  /**
   * Identifica os itens do orçamento (vidro, acessórios e mão de obra) que NÃO
   * possuem preço cadastrado no banco. Esses são os candidatos às sugestões de IA.
   */
  private async buildMissingItems(parsed: any): Promise<string[]> {
    const missing: string[] = [];

    if (parsed.glass_type_id) {
      const glass = await scoped('glass_prices').where('id', parsed.glass_type_id).first();
      const hasGlassPrice = glass && (Number(glass.sell_price_per_m2) > 0 || Number(glass.sell_price) > 0);
      if (!hasGlassPrice) {
        missing.push(parsed.glass_name || 'Vidro');
      }
    }

    if (parsed.template_id) {
      const templateItems = await scoped('template_items').where('template_id', parsed.template_id);
      for (const ti of templateItems) {
        if (ti.item_type === 'ACESSORIO' && ti.product_id) {
          const acc = await scoped('accessories').where('id', ti.product_id).first();
          if (!acc || !(Number(acc.sell_price) > 0)) {
            missing.push(acc?.name || ti.product_name || 'Acessório do Modelo');
          }
        } else if (ti.item_type === 'MAO_DE_OBRA' && ti.product_id) {
          const labor = await scoped('labor_prices').where('id', ti.product_id).first();
          if (!labor || !(Number(labor.base_price) > 0)) {
            missing.push(labor?.service_name || labor?.name || ti.product_name || 'Mão de obra');
          }
        }
      }
    }

    return missing;
  }

  /**
   * Medidas do orçamento. `m2` e `linear` são TOTAIS (peça x quantidade);
   * `widthM` e `sumSidesM` são de UMA peça, com os lados já arredondados (REG-002).
   */
  private calculateDimensions(parsed: any, calculator: Calculator) {
    // Área total declarada diretamente (ex.: "120 m²") tem prioridade sobre largura×altura.
    if (parsed.total_area_m2 && parsed.total_area_m2 > 0) {
      return { m2: parsed.total_area_m2, linear: 0, widthM: 0, sumSidesM: 0, pieces: 1 };
    }
    const pieces = Math.max(1, Number(parsed.pieces) || 1);
    const hasDimensions = Boolean(parsed.width_cm && parsed.height_cm);
    if (!hasDimensions) return { m2: 0, linear: 0, widthM: 0, sumSidesM: 0, pieces };

    const pieceM2 = calculator.calculateM2(parsed.width_cm, parsed.height_cm);
    const sides = calculator.roundedSidesM(parsed.width_cm, parsed.height_cm);
    const sumSidesM = new Decimal(sides.width).add(sides.height).toNumber();
    return {
      m2: new Decimal(pieceM2).mul(pieces).toNumber(),
      linear: new Decimal(sumSidesM).mul(2).mul(pieces).toNumber(),
      widthM: sides.width,
      sumSidesM,
      pieces,
    };
  }

  /** Folhas do produto: o nome do modelo ("... 4 Folhas") manda; senão, o texto. */
  private async resolveFolhas(parsed: any): Promise<number> {
    if (parsed.template_id) {
      const tpl = await scoped('product_templates').where('id', parsed.template_id).first();
      const m = String(tpl?.name || '').match(/(\d+)\s*folhas?/i);
      if (m) return parseInt(m[1], 10);
    }
    return Math.max(1, Number(parsed.folhas) || 1);
  }

  private async calculateGlassItem(context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, m2 } = context;
    // Cria o item de vidro sempre que houver área (dimensões ou área total declarada).
    // O handler decide se consegue precificar (tabela, IA ou preço declarado pelo usuário).
    if (m2 > 0) {
      return this.handlers.VIDRO.process(null, context);
    }
    return null;
  }

  private async processTemplateItems(templateId: string, context: HandlerContext, budgetItems: CalculatedBudgetItem[]): Promise<Decimal> {
    let subtotal = new Decimal(0);
    const templateItems = await scoped('template_items').where('template_id', templateId);

    for (const tItem of templateItems) {
      if (tItem.item_type === 'VIDRO') continue;
      const handler = this.handlers[tItem.item_type];
      if (handler) {
        const item = await handler.process(tItem, context);
        if (item) {
          budgetItems.push(item);
          subtotal = subtotal.add(item.total_price);
          context.sortOrder++;
        }
      }
    }
    return subtotal;
  }

  private async saveBudgetTransaction(data: {
    client_id: string;
    subtotalNum: number;
    parsed: any;
    budgetItems: CalculatedBudgetItem[];
    defaultValidity: number;
  }) {
    let savedBudget = null;
    await db.transaction(async (trx) => {
      const seqRes = await trx.raw("SELECT nextval('budget_number_seq') AS nextval");
      const rawVal = seqRes.rows[0]?.nextval || seqRes.rows[0]?.[Object.keys(seqRes.rows[0])[0]];
      const budgetNumber = parseInt(rawVal);
      if (isNaN(budgetNumber)) {
        throw new Error("Não foi possível obter o número do orçamento da sequence 'budget_number_seq'");
      }

      const client = await scoped('clients', trx).where('id', data.client_id).first();

      const [budgetId] = await trx('budgets').insert(withCompany({
        client_id: data.client_id,
        number: budgetNumber,
        status: 'EM_ELABORACAO',
        validity_days: data.defaultValidity,
        payment_condition: 'A Combinar',
        subtotal: data.subtotalNum,
        total: data.subtotalNum,
        obs: data.parsed.warnings.length > 0 ? `Avisos do Assistente:\n- ${data.parsed.warnings.join('\n- ')}` : '',
      })).returning('id');

      const budgetIdValue = budgetId.id || budgetId;

      // Preenche o search_text dos itens para o RAG.
      const itemsToInsert = data.budgetItems.map(item => {
        const searchText = sanitizeSearchText(
          `${item.item_type || ''} ${item.description || ''}`
        );
        return {
          ...item,
          budget_id: budgetIdValue,
          search_text: searchText,
        };
      });

      if (itemsToInsert.length > 0) {
        await trx('budget_items').insert(withCompany(itemsToInsert));
      }

      const videoItem = itemsToInsert.find((i) => i.item_type === 'VIDRO');
      const budgetSearchText = sanitizeSearchText(
        `orcamento ${budgetNumber} ${client?.name || ''} ${videoItem?.description || ''}`
      );
      await scoped('budgets', trx).where('id', budgetIdValue).update({ search_text: budgetSearchText });

      savedBudget = await scoped('budgets', trx).where('id', budgetIdValue).first();
    });
    return savedBudget;
  }

  public async parseAndCreate(
    client_id: string,
    text: string,
    explicitTemplateId?: string | null,
    exampleId?: string | null
  ) {
    // O cliente tem de ser da empresa, antes de ler o texto ou chamar a IA.
    const client = await scoped('clients').where('id', client_id).first();
    if (!client) throw new Error('Cliente não encontrado');

    const parsed = await parseBudgetText(text);
    
    if (explicitTemplateId) {
      parsed.template_id = explicitTemplateId;
      parsed.template_matched = true;
    }

    // Após extrair medidas do texto
    let width = parsed.width_cm;
    let height = parsed.height_cm;

    // Se não encontrou medidas no texto, tentar usar as do exemplo
    if ((!width || !height) && exampleId) {
      const example = await db('budget_examples').where('id', exampleId).first();
      if (example) {
        if (example.template_id && !parsed.template_id) {
          parsed.template_id = example.template_id;
          parsed.template_matched = true;
        }
        if (example.default_width && example.default_height) {
          width = example.default_width;
          height = example.default_height;
        }
        if (example.default_glass_id && !parsed.glass_type_id) {
          parsed.glass_type_id = example.default_glass_id;
          const glassInfo = await scoped('glass_prices').where('id', example.default_glass_id).first();
          if (glassInfo) parsed.glass_name = glassInfo.name;
        }
      }
    }

    if (parsed.template_id && !parsed.glass_type_id) {
      const tpl = await scoped('product_templates').where('id', parsed.template_id).first();
      if (tpl && tpl.default_glass_id) {
        parsed.glass_type_id = tpl.default_glass_id;
        const glassInfo = await scoped('glass_prices').where('id', tpl.default_glass_id).first();
        if (glassInfo) parsed.glass_name = glassInfo.name;
      }
    }

    // Se o usuário declarou uma área total direta (ex.: "box 120 m²"), usar como medida de área.
    // Nesse caso não há largura/altura individuais — o m² entra direto no item de vidro.
    if (parsed.total_area_m2 && parsed.total_area_m2 > 0) {
      width = null;
      height = null;
      parsed.warnings.push(
        `Área total informada: ${parsed.total_area_m2} m². Aplicada diretamente no item de vidro.`
      );
    } else if (!width || !height) {
      if (parsed.single_measure_m) {
        // Medida única interpretada (ex.: "janela 1,5m" -> largura 150cm).
        // Usa a medida como largura e uma altura padrão, avisando para confirmar.
        width = Math.round(parsed.single_measure_m * 100);
        if (!height) height = 100;
        parsed.warnings.push(
          `Medida única de ${parsed.single_measure_m} m interpretada como largura (${width}cm). ` +
          'Confirme a altura real do serviço.'
        );
      } else {
        // Se NÃO tem medidas e nem área total, usar um valor padrão (100x100) com aviso
        width = 100;
        height = 100;
        parsed.warnings.push('Medidas não informadas. Usando 100x100cm como padrão. Ajuste as medidas reais.');
      }
    }

    parsed.width_cm = width;
    parsed.height_cm = height;

    const parameters = await this.fetchParameters();

    const calculator = new Calculator({
      ARREDONDAMENTO_CM: parameters.rounding_cm || 0.5,
      // A chave gravada pela migration 003 é rounding_m2_places.
      ARREDONDAMENTO_M2_CASAS: parameters.rounding_m2_places ?? parameters.rounding_m2_decimals ?? 2,
      ARREDONDAMENTO_M2_TIPO: parameters.rounding_m2_type || 'ceil'
    });

    const { m2, linear, widthM, sumSidesM, pieces } = this.calculateDimensions(parsed, calculator);
    parsed.pieces = pieces;
    parsed.folhas = await this.resolveFolhas(parsed);
    const profile = (await this.fetchCompanyProfile()) || this.getProfile(parameters);
    const extractedParams = await this.buildSuggestionParams(parsed);
    const missingItems = await this.buildMissingItems(parsed);
    const suggestedPrices = await suggestPrices(extractedParams, missingItems, profile, text);

    const context: HandlerContext = {
      parsed,
      m2,
      linear,
      widthM,
      sumSidesM,
      folhas: parsed.folhas,
      pieces,
      text,
      sortOrder: 0,
      suggestedPrices,
      priceProfile: profile,
    };
    const budgetItems: CalculatedBudgetItem[] = [];
    let subtotal = new Decimal(0);

    const glassItem = await this.calculateGlassItem(context);
    if (glassItem) {
      budgetItems.push(glassItem);
      subtotal = subtotal.add(glassItem.total_price);
      context.sortOrder++;
    }

    if (parsed.template_id) {
      const itemsSubtotal = await this.processTemplateItems(parsed.template_id, context, budgetItems);
      subtotal = subtotal.add(itemsSubtotal);
    }

    // Se template_items estiver vazio e 0 itens calculados quando um template/exemplo foi utilizado
    if ((explicitTemplateId || exampleId || parsed.template_matched) && budgetItems.length === 0) {
      throw new Error('Template sem itens configurados. Adicione itens ao modelo.');
    }

    const subtotalNum = subtotal.toNumber();
    const defaultValidity = parameters.default_validity_days ?? parameters.default_budget_validity_days ?? 7;

    const savedBudget = await this.saveBudgetTransaction({
      client_id,
      subtotalNum,
      parsed,
      budgetItems,
      defaultValidity
    });

    return serializeDecimal({
      parsed,
      calculated: {
        m2,
        linear,
        subtotal: subtotalNum
      },
      budget: savedBudget,
      items: budgetItems
    });
  }

  public async getBudget(id: string) {
    const budget = await scoped('budgets').where('id', id).first();
    if (!budget) return null;
    const items = await scoped('budget_items').where('budget_id', id).orderBy('sort_order', 'asc');
    const client = await scoped('clients').where('id', budget.client_id).first();
    const client_name = client?.name || budget.client_name || null;
    
    return serializeDecimal({ ...budget, client_name, items, client });
  }

  public async listBudgets(options: {
    clientId?: string;
    search?: string;
    status?: string | string[];
    period?: string;
    sort?: string;
    order?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  } = {}) {
    const pageNum = Math.max(1, Number(options.page) || 1);
    const limitNum = Math.max(1, Math.min(100, Number(options.limit) || 20));
    const offset = (pageNum - 1) * limitNum;

    const hasCodeCol = await db.schema.hasColumn('clients', 'code');

    const buildBaseQuery = () => {
      let qb = scoped('budgets')
        .join('clients', 'budgets.client_id', 'clients.id')
        .whereNull('budgets.deleted_at');

      if (options.clientId) {
        qb = qb.where('budgets.client_id', options.clientId);
      }

      if (options.status) {
        const rawStatus = Array.isArray(options.status) ? options.status : [options.status];
        const validStatuses = rawStatus.filter(s => s && s !== 'all');
        if (validStatuses.length > 0) {
          qb = qb.whereIn('budgets.status', validStatuses);
        }
      }

      if (options.period && options.period !== 'all') {
        const now = new Date();
        let startDate: Date | null = null;
        if (options.period === '7d') {
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        } else if (options.period === '30d') {
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        } else if (options.period === '90d') {
          startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        } else if (options.period === '12m') {
          startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        }
        if (startDate) {
          qb = qb.where('budgets.created_at', '>=', startDate);
        }
      }

      if (options.search) {
        const rawSearch = options.search.trim();
        const escaped = rawSearch.replace(/[%_]/g, '\\$&');
        const cleanDigits = rawSearch.replace(/\D/g, '');
        // Número do orçamento e código do cliente são INTEGER (int4).
        // Evita overflow quando o termo contém muitos dígitos (ex.: telefone/CPF completo).
        const numMatch = cleanDigits ? parseInt(cleanDigits, 10) : null;
        const numInRange = numMatch !== null && !isNaN(numMatch) && numMatch <= 2147483647;

        qb = qb.where(function() {
          if (numInRange) {
            this.where('budgets.number', numMatch);
            if (hasCodeCol) {
              this.orWhere('clients.code', numMatch);
            }
          }
          this.orWhere('clients.name', 'ilike', `%${escaped}%`)
              .orWhere('clients.phone', 'ilike', `%${escaped}%`)
              .orWhereExists(function() {
                this.select('id')
                    .from('budget_items')
                    .whereRaw('budget_items.budget_id = budgets.id')
                    .where('budget_items.description', 'ilike', `%${escaped}%`);
              });
        });
      }

      return qb;
    };

    const countQb = buildBaseQuery();
    const [countRes] = await countQb.clone().count('budgets.id as total');
    const total = parseInt(countRes.total as string, 10) || 0;

    const dataQb = buildBaseQuery();
    const selectCols: any[] = [
      'budgets.*',
      'clients.name as client_name',
      'clients.phone as client_phone',
      db.raw(`(
        SELECT description FROM budget_items 
        WHERE budget_items.budget_id = budgets.id 
        ORDER BY sort_order ASC 
        LIMIT 1
      ) as main_product`)
    ];

    if (hasCodeCol) {
      selectCols.push('clients.code as client_code');
    }

    dataQb.select(selectCols);

    let sortCol = 'budgets.created_at';
    if (options.sort === 'total') sortCol = 'budgets.total';
    else if (options.sort === 'number') sortCol = 'budgets.number';

    const orderDir = options.order === 'asc' ? 'asc' : 'desc';

    const rows = await dataQb.orderBy(sortCol, orderDir).limit(limitNum).offset(offset);

    const summaryQb = buildBaseQuery();
    const summaryRows = await summaryQb.select('budgets.status', 'budgets.total');
    let total_count = summaryRows.length;
    let em_elaboracao_count = 0;
    let aprovados_count = 0;
    let valor_total_aprovados = 0;

    summaryRows.forEach((r: any) => {
      if (r.status === 'EM_ELABORACAO' || r.status === 'RASCUNHO') em_elaboracao_count++;
      if (r.status === 'APROVADO_OS_GERADA') {
        aprovados_count++;
        valor_total_aprovados += Number(r.total || 0);
      }
    });

    return serializeDecimal({
      data: rows,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1
      },
      summary: {
        total_count,
        em_elaboracao_count,
        aprovados_count,
        valor_total_aprovados
      }
    });
  }

  public async batchUpdateStatus(ids: string[], status: string) {
    if (!ids || !ids.length) return { updated: 0 };
    const updated = await scoped('budgets')
      .whereIn('id', ids)
      .update({ status, updated_at: new Date() });
    return { updated };
  }

  public async updateBudget(id: string, data: UpdateBudgetDTO) {
    return await db.transaction(async (trx) => {
      const budget = await scoped('budgets', trx).where('id', id).first();
      if (!budget) throw new Error("Orçamento não encontrado");
      if (budget.status !== 'EM_ELABORACAO') {
        throw new Error("Apenas orçamentos em elaboração podem ser editados (ANTI-004)");
      }

      let subtotal = new Decimal(0);
      
      // Update Items
      if (data.items) {
        await scoped('budget_items', trx).where('budget_id', id).del();
        const itemsToInsert = data.items.map((item, index) => {
          const qty = new Decimal(item.quantity);
          const price = new Decimal(item.unit_price);
          const total = qty.mul(price);
          subtotal = subtotal.add(total);
          
          return {
            budget_id: id,
            item_type: item.item_type,
            product_id: item.product_id,
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            unit_price: item.unit_price,
            total_price: total.toNumber(),
            is_custom: item.is_custom,
            sort_order: index,
            search_text: sanitizeSearchText(`${item.item_type || ''} ${item.description || ''}`),
          };
        });
        if (itemsToInsert.length > 0) {
          await trx('budget_items').insert(withCompany(itemsToInsert));
        }
      } else {
        // calculate subtotal from existing items
        const existingItems = await scoped('budget_items', trx).where('budget_id', id);
        for (const item of existingItems) {
          subtotal = subtotal.add(new Decimal(item.total_price));
        }
      }

      // Calculate Total
      const calc = new Calculator();
      const finalTotal = calc.applyDiscount(
        subtotal.toNumber(), 
        data.discount_type || budget.discount_type, 
        data.discount_value !== undefined ? data.discount_value : budget.discount_value
      );

      await scoped('budgets', trx).where('id', id).update({
        discount_type: data.discount_type !== undefined ? data.discount_type : budget.discount_type,
        discount_value: data.discount_value !== undefined ? data.discount_value : budget.discount_value,
        obs: data.obs !== undefined ? data.obs : budget.obs,
        subtotal: subtotal.toNumber(),
        total: finalTotal,
        updated_at: new Date()
      });

      // Mantém o search_text do orçamento atualizado para o RAG.
      const client = await scoped('clients', trx).where('id', budget.client_id).first();
      const videoItem = data.items && data.items.length > 0
        ? data.items.find((i) => i.item_type === 'VIDRO')
        : null;
      const budgetSearchText = sanitizeSearchText(
        `orcamento ${budget.number} ${client?.name || ''} ${videoItem?.description || ''}`
      );
      if (budgetSearchText) {
        await scoped('budgets', trx).where('id', id).update({ search_text: budgetSearchText });
      }

      const updated = await scoped('budgets', trx).where('id', id).first();
      const updatedItems = await scoped('budget_items', trx).where('budget_id', id).orderBy('sort_order', 'asc');
      return serializeDecimal({ ...updated, items: updatedItems });
    });
  }

  public async updateBudgetItem(
    itemId: string,
    data: { unit_price?: number; quantity?: number; ai_suggested?: boolean }
  ) {
    return await db.transaction(async (trx) => {
      const item = await scoped('budget_items', trx).where('id', itemId).first();
      if (!item) throw new Error('Item do orçamento não encontrado.');

      // Regra ANTI-005: orçamento já aprovado não pode ter itens editados.
      const budget = await scoped('budgets', trx).where('id', item.budget_id).first();
      if (!budget) throw new Error('Orçamento não encontrado.');
      if (budget.status !== 'EM_ELABORACAO') {
        throw new Error('Apenas orçamentos em elaboração podem ter itens editados (ANTI-005)');
      }

      const unitPrice = data.unit_price !== undefined ? Number(data.unit_price) : Number(item.unit_price);
      const quantity = data.quantity !== undefined ? Number(data.quantity) : Number(item.quantity);
      if (Number.isNaN(unitPrice) || unitPrice < 0) throw new Error('Preço unitário inválido.');
      if (Number.isNaN(quantity) || quantity < 0) throw new Error('Quantidade inválida.');

      const totalPrice = unitPrice * quantity;

      // Ajuste manual: sempre remove a marcação de sugestão da IA.
      const aiSuggested = data.ai_suggested !== undefined ? Boolean(data.ai_suggested) : false;

      const updateData: any = {
        unit_price: unitPrice,
        quantity,
        total_price: totalPrice,
        ai_suggested: aiSuggested,
        ai_confidence: null,
        confidence: null,
        search_text: sanitizeSearchText(`${item.item_type || ''} ${item.description || ''}`),
      };

      await scoped('budget_items', trx).where('id', itemId).update(updateData);

      // Ciclo de auto-melhoria: quando o vidraceiro ajusta um preço sugerido
      // pela IA, registra o feedback automaticamente (falha silenciosa).
      if (item.ai_suggested && item.ai_log_id) {
        try {
          await recordFeedback(
            item.ai_log_id,
            {
              vidro_price_per_m2: item.item_type === 'VIDRO' ? unitPrice : null as any,
              accessory_prices: item.item_type === 'ACESSORIO' ? { [item.description]: unitPrice } : {},
              labor_price: item.item_type === 'MAO_DE_OBRA' ? unitPrice : null as any,
              confidence: (item.ai_confidence as any) || 'medium',
            },
            'adjusted'
          );
        } catch {
          /* feedback nunca quebra o ajuste de preço */
        }
      }

      // Recalcula o subtotal/total do orçamento.
      const items = await scoped('budget_items', trx).where('budget_id', item.budget_id);
      let subtotal = new Decimal(0);
      for (const it of items) subtotal = subtotal.add(new Decimal(it.total_price));
      const calc = new Calculator();
      const finalTotal = calc.applyDiscount(
        subtotal.toNumber(),
        budget.discount_type,
        budget.discount_value
      );
      await scoped('budgets', trx).where('id', item.budget_id).update({
        subtotal: subtotal.toNumber(),
        total: finalTotal,
        updated_at: new Date(),
      });

      const updated = await scoped('budget_items', trx).where('id', itemId).first();
      return serializeDecimal(updated);
    });
  }

  public async updateStatus(id: string, data: UpdateBudgetStatusDTO) {
    const result = await scoped('budgets').where('id', id).update({
      status: data.status,
      updated_at: new Date()
    }).returning('*');
    if (!result[0]) throw new Error('Orçamento não encontrado');
    return serializeDecimal(result[0]);
  }

  public async deleteBudget(id: string) {
    const budget = await scoped('budgets').where('id', id).first();
    if (!budget) {
      throw Object.assign(new Error('Orçamento não encontrado.'), { statusCode: 404 });
    }
    if (budget.deleted_at) {
      throw Object.assign(new Error('Este orçamento já foi excluído.'), { statusCode: 409 });
    }

    // Exclusão lógica em cascata: a OS gerada, os pagamentos e a agenda saem
    // junto. Sem isso, a OS continuava no Financeiro e na Produção apontando
    // para um orçamento excluído.
    const now = new Date();
    await db.transaction(async (trx) => {
      const orderIds: string[] = await scoped('work_orders', trx)
        .where('budget_id', id)
        .whereNull('deleted_at')
        .pluck('id');
      const linkedTo = (qb: any) => {
        qb.where('budget_id', id);
        if (orderIds.length > 0) qb.orWhereIn('order_id', orderIds);
      };

      await scoped('budgets', trx).where('id', id).update({ deleted_at: now });
      if (orderIds.length > 0) {
        await scoped('work_orders', trx).whereIn('id', orderIds).update({ deleted_at: now });
      }
      await scoped('payments', trx).whereNull('deleted_at').where(linkedTo).update({ deleted_at: now });
      await scoped('schedule_events', trx).whereNull('deleted_at').where(linkedTo).update({ deleted_at: now });
    });

    return { success: true };
  }
}

export const budgetService = new BudgetService();
